import { ApiTags } from '@nestjs/swagger';
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { idValido } from '../common/id-valido.pipe.js';
import { LimitePorMinuto } from '../common/limite.decorator.js';
import { LIMITE_POR_MINUTO } from '../common/reglas-negocio.js';

import { SoloAdmin } from '../auth/decorators/solo-admin.decorator.js';
import { Usuario } from '../auth/decorators/usuario.decorator.js';
import { ConAcceso } from '../auth/decorators/con-acceso.decorator.js';
import { AccesoActual } from '../auth/acceso.js';
import type { Acceso } from '../auth/acceso.js';
import { TicketService } from './ticket.service.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { LlegadaDto, ServirDto } from './dto/en-vivo.dto.js';
import { EntregarTicketDto } from './dto/entregar-ticket.dto.js';
import { FiltroTicketsDto } from './dto/filtro-tickets.dto.js';
import { ReagendarTicketDto } from './dto/reagendar-ticket.dto.js';
import { UpdateTicketDto } from './dto/update-ticket.dto.js';

@ApiTags('tickets')
@Controller('tickets')
export class TicketController {
  constructor(private readonly ticketService: TicketService) {}

  // POST /tickets  (con sesión: se entra con el correo y un código)
  @Post()
  @ConAcceso()
  @LimitePorMinuto(LIMITE_POR_MINUTO.pedidos)
  create(@Body() dto: CreateTicketDto, @AccesoActual() acceso: Acceso) {
    return this.ticketService.create(dto, acceso);
  }

  // GET /tickets?id_user=&estado=
  // Admin: todos (id_user filtra). Cliente/invitado: solo los suyos.
  @Get()
  @ConAcceso()
  findAll(@Query() filtros: FiltroTicketsDto, @AccesoActual() acceso: Acceso) {
    return this.ticketService.findAll(filtros, acceso);
  }

  // GET /tickets/mios  (historial del perfil: solo los de la cuenta con sesión,
  // también para el admin). Va antes de :id para que "mios" no se tome como id.
  @Get('mios')
  @ConAcceso()
  findMios(@AccesoActual() acceso: Acceso) {
    return this.ticketService.findMios(acceso);
  }

  // GET /tickets/:id  (admin o dueño)
  @Get(':id')
  @ConAcceso()
  findOne(@Param('id', idValido) id: string, @AccesoActual() acceso: Acceso) {
    return this.ticketService.findOne(id, acceso);
  }

  // PATCH /tickets/entregar (admin) — va antes de :id
  @Patch('entregar')
  @SoloAdmin()
  entregar(@Body() dto: EntregarTicketDto, @Usuario('sub') id_admin: string) {
    return this.ticketService.entregar(dto, id_admin);
  }

  // PATCH /tickets/:id/llegada  (admin, pantalla En vivo)
  @Patch(':id/llegada')
  @SoloAdmin()
  marcarLlegada(
    @Param('id', idValido) id: string,
    @Body() dto: LlegadaDto,
    @Usuario('sub') id_admin: string,
  ) {
    return this.ticketService.marcarLlegada(id, dto, id_admin);
  }

  // PATCH /tickets/:id/items/:id_item  (admin: la cocina tacha lo servido)
  @Patch(':id/items/:id_item')
  @SoloAdmin()
  servir(
    @Param('id', idValido) id: string,
    @Param('id_item', idValido) id_item: string,
    @Body() dto: ServirDto,
    @Usuario('sub') id_admin: string,
  ) {
    return this.ticketService.servir(id, id_item, dto, id_admin);
  }

  // PATCH /tickets/:id/reactivar  (admin)
  @Patch(':id/reactivar')
  @SoloAdmin()
  reactivar(
    @Param('id', idValido) id: string,
    @Usuario('sub') id_admin: string,
  ) {
    return this.ticketService.reactivar(id, id_admin);
  }

  // POST /tickets/:id/reenviar-correo  (admin, solo confirmados)
  @Post(':id/reenviar-correo')
  @SoloAdmin()
  reenviarCorreo(
    @Param('id', idValido) id: string,
    @Usuario('sub') id_admin: string,
  ) {
    return this.ticketService.reenviarCorreo(id, id_admin);
  }

  // PATCH /tickets/:id/reagendar  (admin, solo confirmados)
  @Patch(':id/reagendar')
  @SoloAdmin()
  reagendar(
    @Param('id', idValido) id: string,
    @Body() dto: ReagendarTicketDto,
    @Usuario('sub') id_admin: string,
  ) {
    return this.ticketService.reagendar(id, dto, id_admin);
  }

  // PATCH /tickets/:id  (admin: notas o cancelar)
  @Patch(':id')
  @SoloAdmin()
  update(
    @Param('id', idValido) id: string,
    @Body() dto: UpdateTicketDto,
    @Usuario('sub') id_admin: string,
  ) {
    return this.ticketService.update(id, dto, id_admin);
  }

  // DELETE /tickets/:id  ("Volver" desde la ventana de pago; admin o dueño)
  @Delete(':id')
  @ConAcceso()
  remove(@Param('id', idValido) id: string, @AccesoActual() acceso: Acceso) {
    return this.ticketService.remove(id, acceso);
  }
}
