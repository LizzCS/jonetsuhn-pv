import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { PrismaService } from '../../prisma/prisma.service.js';
import type { Role } from '../decorators/role.enums.js';
import { ROLES_KEY } from '../decorators/roles.decorators.js';
import type { UsuarioToken } from '../decorators/usuario.decorator.js';

// Va después de JwtAuthGuard. El rol se lee de la BD (no del token):
// si a alguien le quitan el rol de admin o lo desactivan, pierde el
// acceso en ese momento y no cuando vence su sesión.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Si el endpoint no pide un rol, se permite
    if (!roles) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user as UsuarioToken | undefined;

    const actual = user
      ? await this.prisma.user.findFirst({
          where: { id_user: user.sub, activo: true },
          select: { rol: true },
        })
      : null;

    if (!actual || !roles.includes(actual.rol)) {
      throw new ForbiddenException('No tienes permiso para acceder');
    }

    return true;
  }
}
