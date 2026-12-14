import { applyDecorators, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ApiTooManyRequestsResponse } from '@nestjs/swagger';

// Máximo de peticiones por minuto desde una misma IP a este endpoint.
// Solo se usa en los sensibles (códigos, login, pedidos): las lecturas
// públicas no tienen límite porque el servidor de la web las pide todas
// desde la misma IP.
export function LimitePorMinuto(limite: number) {
  return applyDecorators(
    UseGuards(ThrottlerGuard),
    Throttle({ default: { limit: limite, ttl: 60_000 } }),
    ApiTooManyRequestsResponse({ description: 'Demasiados intentos' }),
  );
}
