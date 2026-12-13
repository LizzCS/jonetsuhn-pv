import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../prisma/prisma.service.js';
import { CorreoService } from '../correo/correo.service.js';
import { minutosDesdeAhora } from '../common/fechas.js';
import { esErrorPrisma } from '../common/prisma-utils.js';
import {
  MAX_INTENTOS_CODIGO,
  MINUTOS_CODIGO_VERIFICACION,
  SEGUNDOS_ENTRE_CODIGOS,
} from '../common/reglas-negocio.js';
import { CompletarDto } from './dto/verificar-dto.js';

const BLOQUEADO =
  'Este correo no puede entrar ni hacer pedidos. Escríbenos si crees que es un error';

function sinActivo<T extends { activo: boolean }>(u: T): Omit<T, 'activo'> {
  const copia: Partial<T> = { ...u };
  delete copia.activo;
  return copia as Omit<T, 'activo'>;
}

// Lo que se devuelve del usuario al entrar
const camposEntrada = {
  id_user: true,
  nombre: true,
  apellido: true,
  telefono: true,
  email: true,
  rol: true,
} as const;

// Entrar con el correo: se manda un código de 6 dígitos y quien lo escribe
// demuestra que el correo es suyo. No hace falta contraseña (quien tiene
// una puede seguir usando POST /auth/login). Si el correo es nuevo, la
// cuenta se crea después, con sus datos (completarRegistro).
//
// Los usuarios que antes pedían como "invitado" son usuarios sin
// contraseña con ese correo: al entrar con el código ven sus pedidos.
@Injectable()
export class VerificacionService {
  private readonly secreto: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly correo: CorreoService,
    config: ConfigService,
  ) {
    this.secreto = config.getOrThrow<string>('JWT_SECRET');
  }

  // PASO 1 - Manda el código (uno por minuto por correo)
  async enviarCodigo(email: string) {
    const anterior = await this.prisma.codigo_entrada.findUnique({
      where: { email },
      select: { enviado_en: true },
    });
    this.exigirEspera(anterior?.enviado_en);

    const codigo = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const datos = {
      codigo_hash: this.hashCodigo(email, codigo),
      intentos: 0,
      expira_en: minutosDesdeAhora(MINUTOS_CODIGO_VERIFICACION),
      enviado_en: new Date(),
    };

    await this.prisma.codigo_entrada.upsert({
      where: { email },
      create: { email, ...datos },
      update: datos,
    });

    const usuario = await this.prisma.user.findUnique({
      where: { email },
      select: { nombre: true },
    });
    const enviado = await this.correo.enviarCodigoVerificacion(
      email,
      usuario?.nombre ?? null,
      codigo,
    );

    if (!enviado) {
      // Sin correo no hay forma de entrar: se descarta para reintentar ya
      await this.prisma.codigo_entrada.deleteMany({ where: { email } });

      throw new ServiceUnavailableException(
        'No pudimos enviar el código a tu correo. Intenta de nuevo en unos minutos',
      );
    }

    return {
      message: `Te enviamos un código a ${email}`,
      email,
      minutos: MINUTOS_CODIGO_VERIFICACION,
    };
  }

  // PASO 2 - Comprueba el código. Devuelve el usuario de ese correo, o
  // null si es nuevo (falta completarRegistro). Un usuario desactivado
  // por el admin no entra.
  async verificarCodigo(email: string, codigo: string) {
    const pendiente = await this.prisma.codigo_entrada.findUnique({
      where: { email },
    });

    if (!pendiente) {
      throw new BadRequestException(
        'No hay un código pendiente para ese correo. Pide uno nuevo',
      );
    }

    if (pendiente.expira_en <= new Date()) {
      throw new BadRequestException('El código venció. Pide uno nuevo');
    }

    // Se gasta el intento antes de comparar: así dos peticiones
    // simultáneas no pueden pasarse del máximo
    const { count } = await this.prisma.codigo_entrada.updateMany({
      where: { email, intentos: { lt: MAX_INTENTOS_CODIGO } },
      data: { intentos: { increment: 1 } },
    });

    if (count === 0) {
      throw new BadRequestException(
        'Demasiados intentos con este código. Pide uno nuevo',
      );
    }

    if (!this.codigoCorrecto(email, codigo, pendiente.codigo_hash)) {
      const restantes = MAX_INTENTOS_CODIGO - (pendiente.intentos + 1);

      throw new BadRequestException(
        restantes > 0
          ? `Código incorrecto. Te quedan ${restantes} intentos`
          : 'Código incorrecto. Pide un código nuevo',
      );
    }

    await this.prisma.codigo_entrada.deleteMany({ where: { email } });

    const usuario = await this.prisma.user.findUnique({
      where: { email },
      select: { ...camposEntrada, activo: true },
    });

    if (!usuario) return null;
    if (!usuario.activo) throw new ForbiddenException(BLOQUEADO);

    return sinActivo(usuario);
  }

  // PASO 3 (solo correos nuevos) - Crea la cuenta, sin contraseña.
  // El correo ya se comprobó en el paso 2.
  async completarRegistro(email: string, dto: CompletarDto) {
    const existente = await this.prisma.user.findUnique({
      where: { email },
      select: { ...camposEntrada, activo: true },
    });

    // Se creó entre el paso 2 y este (p. ej. en otra pestaña): se usa esa
    if (existente) {
      if (!existente.activo) throw new ForbiddenException(BLOQUEADO);
      return sinActivo(existente);
    }

    try {
      return await this.prisma.user.create({
        data: {
          email,
          nombre: dto.nombre,
          apellido: dto.apellido,
          telefono: dto.telefono,
          rol: 'cliente',
        },
        select: camposEntrada,
      });
    } catch (error) {
      // Dos pestañas completando a la vez: gana la primera
      if (esErrorPrisma(error, 'P2002')) {
        return this.prisma.user.findUniqueOrThrow({
          where: { email },
          select: camposEntrada,
        });
      }
      throw error;
    }
  }

  private exigirEspera(enviado_en: Date | undefined) {
    if (!enviado_en) return;

    const segundos = Math.ceil(
      SEGUNDOS_ENTRE_CODIGOS - (Date.now() - enviado_en.getTime()) / 1000,
    );

    if (segundos > 0) {
      throw new HttpException(
        `Espera ${segundos} segundos para pedir otro código`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  // HMAC con el secreto del servidor: si alguien lee la tabla, no puede
  // probar los 6 dígitos sin conocer el secreto
  private hashCodigo(email: string, codigo: string): string {
    return createHmac('sha256', this.secreto)
      .update(`${email}:${codigo}`)
      .digest('hex');
  }

  private codigoCorrecto(email: string, codigo: string, hash: string) {
    const esperado = Buffer.from(hash, 'hex');
    const recibido = Buffer.from(this.hashCodigo(email, codigo), 'hex');

    return (
      esperado.length === recibido.length && timingSafeEqual(esperado, recibido)
    );
  }
}
