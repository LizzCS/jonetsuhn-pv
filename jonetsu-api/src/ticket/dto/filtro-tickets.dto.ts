import { IsEnum, IsOptional, IsUUID } from 'class-validator';

import { estado_ticket } from '../../generated/prisma/enums.js';

// GET /tickets?id_user=...&estado=...&id_evento=...
export class FiltroTicketsDto {
  // Solo lo usa el admin; un cliente siempre ve únicamente sus tickets
  @IsOptional()
  @IsUUID('all', { message: 'id_user debe ser un UUID válido' })
  id_user?: string;

  // Solo los pedidos de un servicio (pantalla En vivo del admin)
  @IsOptional()
  @IsUUID('all', { message: 'id_evento debe ser un UUID válido' })
  id_evento?: string;

  @IsOptional()
  @IsEnum(estado_ticket, { message: 'estado no es válido' })
  estado?: estado_ticket;
}
