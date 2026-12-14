import { IsEnum } from 'class-validator';

import { rol_user } from '../../generated/prisma/enums.js';

// PATCH /users/:id/rol (solo admin)
export class CambiarRolDto {
  @IsEnum(rol_user, { message: 'rol debe ser cliente o admin' })
  rol!: rol_user;
}
