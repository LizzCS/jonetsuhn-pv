import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Response } from 'express';

import { rol_user } from '../generated/prisma/enums.js';
import type { UsuarioToken } from './decorators/usuario.decorator.js';
import {
  COOKIE_INVITADO,
  COOKIE_REGISTRO,
  COOKIE_SESION,
  MINUTOS_REGISTRO_PENDIENTE,
  opcionesCookie,
} from './acceso.js';
import type { Acceso, TokenInvitado, TokenRegistro } from './acceso.js';

@Injectable()
export class AccesoService {
  constructor(private readonly jwt: JwtService) {}

  // Verifica ambas cookies. Un token inválido o vencido se ignora.
  async leer(
    cookies: Record<string, string | undefined> = {},
  ): Promise<Acceso> {
    const [usuario, ticketsInvitado] = await Promise.all([
      this.leerSesion(cookies[COOKIE_SESION]),
      this.leerInvitado(cookies[COOKIE_INVITADO]),
    ]);

    return { usuario, ticketsInvitado };
  }

  // Correo nuevo ya comprobado con el código: por unos minutos puede
  // completar sus datos para crear la cuenta
  async darRegistroPendiente(res: Response, email: string) {
    const payload: TokenRegistro = { tipo: 'registro', email };
    const token = await this.jwt.signAsync(payload, {
      expiresIn: `${MINUTOS_REGISTRO_PENDIENTE}m`,
    });

    res.cookie(
      COOKIE_REGISTRO,
      token,
      opcionesCookie(MINUTOS_REGISTRO_PENDIENTE * 60 * 1000),
    );
  }

  async leerRegistroPendiente(
    token: string | undefined,
  ): Promise<string | undefined> {
    if (!token) return undefined;

    try {
      const payload = await this.jwt.verifyAsync<Partial<TokenRegistro>>(token);

      return payload.tipo === 'registro' && typeof payload.email === 'string'
        ? payload.email
        : undefined;
    } catch {
      return undefined;
    }
  }

  private async leerSesion(
    token: string | undefined,
  ): Promise<UsuarioToken | undefined> {
    if (!token) return undefined;

    try {
      const payload = await this.jwt.verifyAsync<
        UsuarioToken & { tipo?: string }
      >(token);

      return esTokenSesion(payload)
        ? { sub: payload.sub, email: payload.email, role: payload.role }
        : undefined;
    } catch {
      return undefined;
    }
  }

  // Pedidos hechos como invitado antes de la entrada con código
  private async leerInvitado(token: string | undefined): Promise<string[]> {
    if (!token) return [];

    try {
      const payload = await this.jwt.verifyAsync<Partial<TokenInvitado>>(token);

      return payload.tipo === 'invitado' && Array.isArray(payload.tickets)
        ? payload.tickets.filter((id) => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
  }
}

// Un token de sesión trae sub y un rol válido, y nunca "tipo"
// (así un token de invitado o de registro no sirve como sesión)
export function esTokenSesion(payload: {
  sub?: unknown;
  role?: unknown;
  tipo?: unknown;
}): payload is UsuarioToken {
  return (
    payload.tipo === undefined &&
    typeof payload.sub === 'string' &&
    Object.values(rol_user).includes(payload.role as rol_user)
  );
}
