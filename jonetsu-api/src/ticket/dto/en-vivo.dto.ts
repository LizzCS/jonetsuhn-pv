import { IsBoolean, IsInt, Max, Min } from 'class-validator';

import { MAX_PRODUCTOS_POR_PEDIDO } from '../../common/reglas-negocio.js';

// PATCH /tickets/:id/llegada — el cliente llegó (o se deshace)
export class LlegadaDto {
  @IsBoolean({ message: 'llego debe ser true o false' })
  llego!: boolean;
}

// PATCH /tickets/:id/items/:id_item — cuántos de esa línea ya se sirvieron
export class ServirDto {
  @IsInt({ message: 'servidos debe ser un número entero' })
  @Min(0, { message: 'servidos no puede ser negativo' })
  @Max(MAX_PRODUCTOS_POR_PEDIDO * 10, { message: 'servidos no es válido' })
  servidos!: number;
}
