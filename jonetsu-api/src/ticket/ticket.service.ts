import {
  Injectable,
  Logger,
  BadRequestException,
  ConflictException,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { Prisma } from '../generated/prisma/client.js';
import { estado_pago, estado_ticket } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

import { exigirAdmin } from '../common/admin.js';
import { unidadesOcupadas } from '../common/cupos.js';
import {
  ahoraLocal,
  fechaHoraEvento,
  minutosDesdeAhora,
} from '../common/fechas.js';
import { conReintento } from '../common/prisma-utils.js';
import {
  CODIGO_FORMATO,
  MAX_PRODUCTOS_POR_PEDIDO,
  MAX_RESERVAS_SIN_PAGAR,
  MINUTOS_REINTENTO_PAGO,
  MINUTOS_RESERVA,
  SEGUNDOS_REVISION_VENCIDOS,
} from '../common/reglas-negocio.js';
import { cancelarReservasVencidas } from '../common/vencimientos.js';
import { CorreoService } from '../correo/correo.service.js';
import { esAdmin, exigirAccesoTicket } from '../auth/acceso.js';
import type { Acceso } from '../auth/acceso.js';

import {
  generarCodigoAcceso,
  normalizarCodigoAcceso,
} from './codigo-acceso.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { LlegadaDto, ServirDto } from './dto/en-vivo.dto.js';
import { EntregarTicketDto } from './dto/entregar-ticket.dto.js';
import { FiltroTicketsDto } from './dto/filtro-tickets.dto.js';
import { ReagendarTicketDto } from './dto/reagendar-ticket.dto.js';
import { UpdateTicketDto } from './dto/update-ticket.dto.js';

// Estados de pago que cuentan como pago en curso o aprobado
const PAGOS_ACTIVOS: estado_pago[] = [
  estado_pago.pendiente,
  estado_pago.verificado,
];

// Estados de ticket que ya no se pueden modificar
const TICKETS_CERRADOS: estado_ticket[] = [
  estado_ticket.entregado,
  estado_ticket.cancelado,
];

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

@Injectable()
export class TicketService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TicketService.name);
  private revisionVencidos?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly correo: CorreoService,
  ) {}

  // Revisión periódica de reservas vencidas (además de la que se hace
  // al leer tickets, para que el historial siempre salga al día)
  onModuleInit() {
    this.revisionVencidos = setInterval(() => {
      cancelarReservasVencidas(this.prisma)
        .then((cancelados) => {
          if (cancelados > 0) {
            this.logger.log(`Reservas vencidas canceladas: ${cancelados}`);
          }
        })
        .catch((error: unknown) =>
          this.logger.error(
            'No se pudieron cancelar las reservas vencidas',
            error,
          ),
        );
    }, SEGUNDOS_REVISION_VENCIDOS * 1000);

    this.revisionVencidos.unref();
  }

  onModuleDestroy() {
    clearInterval(this.revisionVencidos);
  }

  // CREATE - Reservar. El dueño es el usuario de la sesión.
  async create(dto: CreateTicketDto, acceso: Acceso) {
    const { id_horario, items, notas } = dto;
    // Topes para que nadie aparte todos los cupos (el admin no los tiene)
    const conTopes = !esAdmin(acceso);

    const unidades = items.reduce((n, item) => n + item.cantidad, 0);
    if (conTopes && unidades > MAX_PRODUCTOS_POR_PEDIDO) {
      throw new BadRequestException(
        `Puedes pedir hasta ${MAX_PRODUCTOS_POR_PEDIDO} productos por pedido`,
      );
    }

    const id_user = this.duenoDelPedido(acceso);

    // P2002 = código de acceso repetido (muy improbable): se reintenta
    return conReintento(
      () =>
        this.prisma.$transaction(async (tx) => {
          const user = await tx.user.findFirst({
            where: { id_user, activo: true },
            select: { id_user: true },
          });

          if (!user) {
            throw new NotFoundException('El usuario no existe');
          }

          // Una reserva sin pagar a la vez: para otra, primero paga esa o
          // deja que venza. Dentro de la transacción para que dos pedidos
          // al mismo tiempo no se salten la regla.
          if (conTopes) {
            const sinPagar = await tx.ticket.findMany({
              where: {
                id_user,
                estado: estado_ticket.reservado,
                expira_en: { gt: new Date() },
              },
              select: { codigo_acceso: true },
              take: MAX_RESERVAS_SIN_PAGAR,
            });

            if (sinPagar.length >= MAX_RESERVAS_SIN_PAGAR) {
              throw new ConflictException(
                `Ya tienes un pedido sin pagar (código ${sinPagar[0].codigo_acceso}). Sube su comprobante o espera a que venza para hacer otro`,
              );
            }
          }

          await this.validarHorarioDisponible(tx, id_horario);

          let total = new Prisma.Decimal(0);

          const productosCalculados: {
            id_producto: string;
            cantidad: number;
            precio_unitario: Prisma.Decimal;
          }[] = [];

          for (const item of items) {
            const producto = await this.validarCupo(
              tx,
              id_horario,
              item.id_producto,
              item.cantidad,
            );

            productosCalculados.push({
              id_producto: item.id_producto,
              cantidad: item.cantidad,
              precio_unitario: producto.precio,
            });

            total = total.plus(producto.precio.mul(item.cantidad));
          }

          return tx.ticket.create({
            data: {
              user: {
                connect: { id_user },
              },
              horario: {
                connect: { id_horario },
              },
              codigo_acceso: generarCodigoAcceso(),
              expira_en: minutosDesdeAhora(MINUTOS_RESERVA),
              total,
              ...(notas !== undefined ? { notas } : {}),
              items: {
                create: productosCalculados.map((producto) => ({
                  producto: {
                    connect: {
                      id_producto: producto.id_producto,
                    },
                  },
                  cantidad: producto.cantidad,
                  precio_unitario: producto.precio_unitario,
                })),
              },
            },
            include: {
              items: true,
            },
          });
        }, SERIALIZABLE),
      'Conflicto al reservar. Intenta nuevamente',
      ['P2034', 'P2002'],
    );
  }

  // READ - Obtener tickets (historial), con filtros opcionales.
  // Admin: todos. Cliente: los de su cuenta. Invitado: los de su cookie.
  async findAll(filtros: FiltroTicketsDto, acceso: Acceso) {
    return this.listar({
      ...this.alcanceTickets(filtros, acceso),
      ...(filtros.estado !== undefined && { estado: filtros.estado }),
      ...(filtros.id_evento !== undefined && {
        horario: { id_evento: filtros.id_evento },
      }),
    });
  }

  // READ - Historial del perfil: solo los pedidos de la cuenta con sesión.
  // No usa findAll porque ahí el admin ve todos los pedidos y la cookie de
  // invitado suma pedidos hechos sin cuenta en ese navegador.
  async findMios(acceso: Acceso) {
    if (!acceso.usuario) {
      throw new UnauthorizedException('Inicia sesión para ver tus pedidos');
    }
    return this.listar({ id_user: acceso.usuario.sub });
  }

  private async listar(where: Prisma.ticketWhereInput) {
    await cancelarReservasVencidas(this.prisma);

    return this.prisma.ticket.findMany({
      where,
      select: {
        id_ticket: true,
        id_user: true,
        id_horario: true,
        codigo_acceso: true,
        estado: true,
        expira_en: true,
        asistio: true,
        llego_en: true,
        notas: true,
        total: true,
        created_at: true,
        user: {
          select: {
            id_user: true,
            nombre: true,
            apellido: true,
          },
        },
        horario: {
          select: {
            hora: true,
            evento: {
              select: {
                id_evento: true,
                nombre: true,
                fecha: true,
                imagen_url: true,
              },
            },
          },
        },
        items: {
          include: {
            producto: {
              select: {
                nombre: true,
                imagen_url: true,
              },
            },
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
    });
  }

  // READ - Obtener ticket por ID. Con "acceso" se exige ser admin o dueño
  // (los usos internos, ya validados como admin, no lo pasan).
  async findOne(id: string, acceso?: Acceso) {
    await cancelarReservasVencidas(this.prisma, { id_ticket: id });

    const ticket = await this.prisma.ticket.findUnique({
      where: {
        id_ticket: id,
      },
      include: {
        user: {
          select: {
            id_user: true,
            nombre: true,
            apellido: true,
          },
        },
        horario: {
          include: {
            evento: {
              select: {
                id_evento: true,
                nombre: true,
                fecha: true,
                imagen_url: true,
                descripcion: true,
              },
            },
          },
        },
        items: {
          include: {
            producto: {
              select: {
                id_producto: true,
                nombre: true,
                imagen_url: true,
              },
            },
          },
        },
        pagos: true,
      },
    });

    if (!ticket) {
      throw new NotFoundException('El ticket no existe');
    }

    if (acceso) {
      exigirAccesoTicket(acceso, ticket);
    }

    return ticket;
  }

  // UPDATE - Solo admin: editar notas o cancelar a pedido del cliente
  async update(id: string, dto: UpdateTicketDto, id_admin: string) {
    await exigirAdmin(this.prisma, id_admin);

    const ticket = await this.findOne(id);

    if (TICKETS_CERRADOS.includes(ticket.estado)) {
      throw new ConflictException(
        ticket.estado === estado_ticket.cancelado
          ? 'El ticket está cancelado; si corresponde, reactívalo'
          : 'El pedido ya fue entregado y no se puede modificar',
      );
    }

    const data: {
      notas?: string | null;
      estado?: typeof estado_ticket.cancelado;
    } = {};

    if (dto.notas !== undefined) {
      data.notas = dto.notas;
    }

    if (dto.estado !== undefined) {
      if (ticket.estado !== estado_ticket.reservado) {
        throw new ConflictException(
          ticket.estado === estado_ticket.confirmado
            ? 'Un ticket confirmado se cancela reembolsando su pago'
            : 'Primero revisa el pago pendiente (verificar o rechazar)',
        );
      }

      // Los pagos rechazados no impiden cancelar
      const pagosActivos = ticket.pagos.filter((pago) =>
        PAGOS_ACTIVOS.includes(pago.estado),
      );

      if (pagosActivos.length > 0) {
        throw new ConflictException(
          'No se puede cancelar un ticket con un pago en curso',
        );
      }

      data.estado = estado_ticket.cancelado;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No se enviaron campos para actualizar');
    }

    return this.prisma.ticket.update({
      where: {
        id_ticket: id,
      },
      data,
    });
  }

  // REACTIVAR - El admin le da un nuevo plazo a un ticket cancelado
  // (por ejemplo, el cliente pagó pero no subió el comprobante a tiempo).
  // Se vuelve a revisar el cupo porque al cancelarse lo soltó.
  async reactivar(id: string, id_admin: string) {
    await cancelarReservasVencidas(this.prisma, { id_ticket: id });

    return conReintento(
      () =>
        this.prisma.$transaction(async (tx) => {
          await exigirAdmin(tx, id_admin);

          const ticket = await tx.ticket.findUnique({
            where: { id_ticket: id },
            include: { items: true, pagos: true },
          });

          if (!ticket) {
            throw new NotFoundException('El ticket no existe');
          }

          if (ticket.estado !== estado_ticket.cancelado) {
            throw new ConflictException(
              'Solo se pueden reactivar tickets cancelados',
            );
          }

          // Con pagos aprobados o reembolsados ya no aplica reactivar
          const pagosQueBloquean = ticket.pagos.filter(
            (pago) => pago.estado !== estado_pago.rechazado,
          );

          if (pagosQueBloquean.length > 0) {
            throw new ConflictException(
              'El ticket tiene pagos registrados; no se puede reactivar',
            );
          }

          await this.validarHorarioDisponible(tx, ticket.id_horario);

          for (const item of ticket.items) {
            await this.validarCupo(
              tx,
              ticket.id_horario,
              item.id_producto,
              item.cantidad,
            );
          }

          return tx.ticket.update({
            where: { id_ticket: id },
            data: {
              estado: estado_ticket.reservado,
              expira_en: minutosDesdeAhora(MINUTOS_REINTENTO_PAGO),
            },
            include: { items: true },
          });
        }, SERIALIZABLE),
      'Conflicto al reactivar el ticket. Intenta nuevamente',
    );
  }

  // REAGENDAR - El admin mueve un ticket confirmado a otro horario cuando
  // el cliente no puede asistir por fuerza mayor. Mismos platos y
  // cantidades; se respetan el total pagado y el código de acceso.
  // El cupo del horario anterior se libera solo al mover el ticket.
  async reagendar(id: string, dto: ReagendarTicketDto, id_admin: string) {
    const ticket = await conReintento(
      () =>
        this.prisma.$transaction(async (tx) => {
          await exigirAdmin(tx, id_admin);

          const ticket = await tx.ticket.findUnique({
            where: { id_ticket: id },
            include: { items: { include: { producto: true } } },
          });

          if (!ticket) {
            throw new NotFoundException('El ticket no existe');
          }

          if (ticket.estado !== estado_ticket.confirmado) {
            throw new ConflictException(
              'Solo se pueden reagendar tickets confirmados',
            );
          }

          if (ticket.id_horario === dto.id_horario) {
            throw new BadRequestException('El ticket ya está en ese horario');
          }

          await this.validarHorarioDisponible(tx, dto.id_horario);

          for (const item of ticket.items) {
            await this.validarCupo(
              tx,
              dto.id_horario,
              item.id_producto,
              item.cantidad,
              item.producto.nombre,
            );
          }

          return tx.ticket.update({
            where: { id_ticket: id },
            data: { id_horario: dto.id_horario },
            include: {
              items: true,
              horario: { include: { evento: true } },
            },
          });
        }, SERIALIZABLE),
      'Conflicto al reagendar el ticket. Intenta nuevamente',
    );

    // Avisar al cliente del nuevo horario (sin esperar el envío)
    void this.correo.enviarTicket(id, 'reagendado');

    return ticket;
  }

  // REENVIAR CORREO - El admin vuelve a mandar el código al cliente
  // (no le llegó, lo borró, o el SMTP falló al confirmar)
  async reenviarCorreo(id: string, id_admin: string) {
    await exigirAdmin(this.prisma, id_admin);

    const ticket = await this.findOne(id);

    if (ticket.estado !== estado_ticket.confirmado) {
      throw new ConflictException(
        'Solo se reenvía el código de tickets confirmados',
      );
    }

    const enviado = await this.correo.enviarTicket(id, 'confirmado');

    if (!enviado) {
      throw new ServiceUnavailableException(
        'No se pudo enviar el correo. Revisa la configuración SMTP',
      );
    }

    return { mensaje: 'Correo reenviado correctamente' };
  }

  // ENTREGAR - El admin valida el código el día del servicio
  async entregar(dto: EntregarTicketDto, id_admin: string) {
    const codigo_acceso = normalizarCodigoAcceso(dto.codigo_acceso);

    if (!CODIGO_FORMATO.test(codigo_acceso)) {
      throw new BadRequestException('codigo_acceso no es válido');
    }

    return this.prisma.$transaction(async (tx) => {
      await exigirAdmin(tx, id_admin);

      const ticket = await tx.ticket.findUnique({
        where: { codigo_acceso },
        include: { horario: { include: { evento: true } } },
      });

      if (!ticket) {
        throw new NotFoundException('No existe un ticket con ese código');
      }

      if (ticket.estado === estado_ticket.entregado) {
        throw new ConflictException('Este pedido ya fue entregado');
      }

      if (ticket.estado !== estado_ticket.confirmado) {
        throw new ConflictException(
          'Solo se pueden entregar tickets con el pago confirmado',
        );
      }

      exigirDiaDelServicio(ticket.horario.evento.fecha);

      // updateMany con el estado en el filtro evita entregar dos veces
      // si dos admins escanean el mismo código al mismo tiempo
      const { count } = await tx.ticket.updateMany({
        where: {
          id_ticket: ticket.id_ticket,
          estado: estado_ticket.confirmado,
        },
        data: {
          estado: estado_ticket.entregado,
          asistio: true,
        },
      });

      if (count === 0) {
        throw new ConflictException('Este pedido ya fue entregado');
      }

      return tx.ticket.findUnique({
        where: { id_ticket: ticket.id_ticket },
        include: { items: true },
      });
    });
  }

  // EN VIVO - El cliente llegó: la cocina ya puede atenderlo.
  // Con llego=false se deshace, si todavía no se le sirvió nada.
  async marcarLlegada(id: string, dto: LlegadaDto, id_admin: string) {
    return this.prisma.$transaction(async (tx) => {
      await exigirAdmin(tx, id_admin);
      const ticket = await ticketDelServicioDeHoy(tx, id);

      if (dto.llego) {
        if (ticket.estado !== estado_ticket.confirmado) {
          throw new ConflictException(
            'Solo se puede marcar la llegada de un pedido con el pago confirmado',
          );
        }
        if (ticket.llego_en) {
          return { llego_en: ticket.llego_en, estado: ticket.estado };
        }
        return tx.ticket.update({
          where: { id_ticket: id },
          data: { llego_en: new Date(), asistio: true },
          select: { llego_en: true, estado: true },
        });
      }

      if (ticket.estado === estado_ticket.entregado) {
        throw new ConflictException('Este pedido ya fue entregado');
      }
      if (ticket.items.some((i) => i.servidos > 0)) {
        throw new ConflictException(
          'Ya se le sirvió algo: destacha sus platos antes de deshacer la llegada',
        );
      }
      return tx.ticket.update({
        where: { id_ticket: id },
        data: { llego_en: null, asistio: null },
        select: { llego_en: true, estado: true },
      });
    });
  }

  // EN VIVO - La cocina tacha (o destacha) lo que va sirviendo. Cuando
  // está todo servido el pedido pasa solo a "entregado", y vuelve a
  // "confirmado" si se destacha algo por error.
  async servir(id: string, id_item: string, dto: ServirDto, id_admin: string) {
    return this.prisma.$transaction(async (tx) => {
      await exigirAdmin(tx, id_admin);
      const ticket = await ticketDelServicioDeHoy(tx, id);

      if (!ticket.llego_en) {
        throw new ConflictException('Marca primero que el cliente llegó');
      }
      if (
        ticket.estado !== estado_ticket.confirmado &&
        ticket.estado !== estado_ticket.entregado
      ) {
        throw new ConflictException('Este pedido no tiene el pago confirmado');
      }

      const item = ticket.items.find((i) => i.id_item === id_item);
      if (!item) {
        throw new NotFoundException('Ese plato no es de este pedido');
      }
      if (dto.servidos > item.cantidad) {
        throw new BadRequestException(
          `De ese plato solo se pidieron ${item.cantidad}`,
        );
      }

      await tx.ticket_item.update({
        where: { id_item },
        data: { servidos: dto.servidos },
      });

      const completo = ticket.items.every(
        (i) =>
          (i.id_item === id_item ? dto.servidos : i.servidos) >= i.cantidad,
      );
      const estado = completo
        ? estado_ticket.entregado
        : estado_ticket.confirmado;

      if (estado !== ticket.estado) {
        await tx.ticket.update({ where: { id_ticket: id }, data: { estado } });
      }
      return { estado };
    });
  }

  // DELETE - "Volver" desde la ventana de pago: libera los platos al
  // instante y el cliente arma un pedido nuevo desde su carrito.
  // Solo tickets reservados sin ningún pago; los cancelados se conservan.
  async remove(id: string, acceso: Acceso) {
    // findOne ya marca como cancelado el ticket si venció
    const ticket = await this.findOne(id, acceso);

    if (ticket.estado !== estado_ticket.reservado) {
      throw new ConflictException(
        'Este pedido ya no se puede retirar. Para cancelarlo, comunícate con el staff',
      );
    }

    if (ticket.pagos.length > 0) {
      throw new ConflictException(
        'Este pedido tiene pagos registrados. Para cancelarlo, comunícate con el staff',
      );
    }

    await this.prisma.ticket.delete({
      where: {
        id_ticket: id,
      },
    });

    return {
      mensaje: 'Ticket eliminado correctamente',
    };
  }

  // El dueño es el usuario de la sesión (se entra con el correo y un código)
  private duenoDelPedido(acceso: Acceso): string {
    if (!acceso.usuario) {
      throw new UnauthorizedException('Inicia sesión para hacer el pedido');
    }

    return acceso.usuario.sub;
  }

  // Qué tickets puede listar quien hace la petición
  private alcanceTickets(
    filtros: FiltroTicketsDto,
    acceso: Acceso,
  ): Prisma.ticketWhereInput {
    if (esAdmin(acceso)) {
      return filtros.id_user !== undefined ? { id_user: filtros.id_user } : {};
    }

    const propios: Prisma.ticketWhereInput[] = [];

    if (acceso.usuario) {
      propios.push({ id_user: acceso.usuario.sub });
    }

    if (acceso.ticketsInvitado.length > 0) {
      propios.push({ id_ticket: { in: acceso.ticketsInvitado } });
    }

    if (propios.length === 0) {
      throw new UnauthorizedException('Inicia sesión para ver tus pedidos');
    }

    return { OR: propios };
  }

  // El horario debe existir, estar abierto, su evento activo y no haber pasado
  private async validarHorarioDisponible(
    tx: Prisma.TransactionClient,
    id_horario: string,
  ) {
    const horario = await tx.horario.findFirst({
      where: { id_horario, activo: true },
      include: { evento: true },
    });

    if (!horario) {
      throw new NotFoundException('El horario no existe');
    }

    if (!horario.abierto || !horario.evento.activo) {
      throw new ConflictException('El horario o evento está cerrado');
    }

    if (fechaHoraEvento(horario.evento.fecha, horario.hora) <= ahoraLocal()) {
      throw new ConflictException('Este horario ya pasó');
    }

    return horario;
  }

  // Comprueba que queden unidades del producto en ese horario y lo devuelve.
  // Ocupan cupo: tickets en revisión, confirmados, entregados y reservas
  // sin vencer. Los cancelados (incluidos los vencidos) no ocupan.
  private async validarCupo(
    tx: Prisma.TransactionClient,
    id_horario: string,
    id_producto: string,
    cantidad: number,
    nombreProducto?: string,
  ) {
    const disponibilidad = await tx.horario_producto.findUnique({
      where: {
        id_horario_id_producto: { id_horario, id_producto },
      },
      include: { producto: true },
    });

    if (
      !disponibilidad ||
      !disponibilidad.activo ||
      !disponibilidad.producto.activo
    ) {
      throw new BadRequestException(
        nombreProducto
          ? `${nombreProducto} no está disponible en ese horario`
          : 'Producto no disponible para este horario',
      );
    }

    const ocupados = await unidadesOcupadas(tx, id_horario, id_producto);
    const disponibles = disponibilidad.cupo_total - ocupados;

    if (cantidad > disponibles) {
      throw new ConflictException(
        `No hay cupos suficientes para ${disponibilidad.producto.nombre} (quedan ${Math.max(disponibles, 0)})`,
      );
    }

    return disponibilidad.producto;
  }
}

// La entrega (y la pantalla En vivo) solo se usa el día del servicio
function exigirDiaDelServicio(fecha: Date) {
  const diaServicio = fecha.toISOString().slice(0, 10);

  if (diaServicio !== ahoraLocal().slice(0, 10)) {
    throw new ConflictException(
      `Este pedido es para el servicio del ${diaServicio}; solo se entrega ese día`,
    );
  }
}

// Pedido con sus platos, solo si su servicio es hoy
async function ticketDelServicioDeHoy(
  tx: Prisma.TransactionClient,
  id_ticket: string,
) {
  const ticket = await tx.ticket.findUnique({
    where: { id_ticket },
    include: { items: true, horario: { include: { evento: true } } },
  });

  if (!ticket) {
    throw new NotFoundException('No existe ese pedido');
  }

  exigirDiaDelServicio(ticket.horario.evento.fecha);
  return ticket;
}
