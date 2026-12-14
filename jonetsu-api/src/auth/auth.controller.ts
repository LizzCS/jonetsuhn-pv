import { ApiTags } from '@nestjs/swagger';
import {
  Controller,
  Post,
  Body,
  Res,
  Get,
  UseGuards,
  Req,
  HttpCode,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response, Request } from 'express';

import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login-dto.js';
import { CompletarDto, CorreoDto, EntrarDto } from './dto/verificar-dto.js';
import { VerificacionService } from './verificacion.service.js';
import {
  COOKIE_INVITADO,
  COOKIE_REGISTRO,
  COOKIE_SESION,
  opcionesCookie,
} from './acceso.js';
import { AccesoService } from './acceso.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { LimitePorMinuto } from '../common/limite.decorator.js';
import { LIMITE_POR_MINUTO } from '../common/reglas-negocio.js';

interface AuthenticatedRequest extends Request {
  user: {
    sub?: unknown;
    role?: unknown;
    tipo?: unknown;
  };
}

const DURACION_SESION_MS = 24 * 60 * 60 * 1000;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly verificacion: VerificacionService,
    private readonly acceso: AccesoService,
  ) {}

  // ---- Entrar con el correo (sin contraseña) ----

  // Paso 1: manda un código de 6 dígitos al correo
  @Post('codigo')
  @HttpCode(200)
  @LimitePorMinuto(LIMITE_POR_MINUTO.codigos)
  codigo(@Body() dto: CorreoDto) {
    return this.verificacion.enviarCodigo(dto.email);
  }

  // Paso 2: con el código correcto entra. Si el correo es nuevo, responde
  // { nuevo: true } y deja una cookie corta para completar sus datos.
  @Post('entrar')
  @HttpCode(200)
  @LimitePorMinuto(LIMITE_POR_MINUTO.verificar)
  async entrar(
    @Body() dto: EntrarDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.verificacion.verificarCodigo(dto.email, dto.codigo);

    if (!user) {
      await this.acceso.darRegistroPendiente(res, dto.email);
      return { nuevo: true, email: dto.email };
    }

    await this.iniciarSesion(res, user);
    return { nuevo: false, user };
  }

  // Paso 3 (solo correos nuevos): nombre, apellido y teléfono
  @Post('completar')
  @HttpCode(200)
  @LimitePorMinuto(LIMITE_POR_MINUTO.verificar)
  async completar(
    @Body() dto: CompletarDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const email = await this.acceso.leerRegistroPendiente(
      (req.cookies as Record<string, string | undefined>)[COOKIE_REGISTRO],
    );

    if (!email) {
      throw new UnauthorizedException(
        'Pasó mucho tiempo desde que escribiste el código. Pide uno nuevo',
      );
    }

    const user = await this.verificacion.completarRegistro(email, dto);

    res.clearCookie(COOKIE_REGISTRO, this.sinDuracion());
    await this.iniciarSesion(res, user);
    return { user };
  }

  // ---- Entrar con contraseña (admins y quien ya tiene una) ----

  @Post('login')
  @LimitePorMinuto(LIMITE_POR_MINUTO.login)
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(loginDto);

    res.cookie(
      COOKIE_SESION,
      result.accessToken,
      opcionesCookie(DURACION_SESION_MS),
    );

    return {
      message: 'Inicio de sesión exitoso',
      user: result.user,
    };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    const opciones = this.sinDuracion();
    res.clearCookie(COOKIE_SESION, opciones);
    res.clearCookie(COOKIE_REGISTRO, opciones);
    // También el acceso de los pedidos hechos como invitado antes de que
    // existiera la entrada con código: en un dispositivo compartido, la
    // siguiente persona no debe poder verlos
    res.clearCookie(COOKIE_INVITADO, opciones);

    return {
      message: 'Sesión cerrada correctamente',
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  getProfile(@Req() req: AuthenticatedRequest) {
    return req.user;
  }

  private async iniciarSesion(
    res: Response,
    user: { id_user: string; email: string; rol: 'cliente' | 'admin' },
  ) {
    const token = await this.authService.emitirToken(user);
    res.cookie(COOKIE_SESION, token, opcionesCookie(DURACION_SESION_MS));
  }

  // clearCookie necesita las mismas opciones, sin maxAge
  private sinDuracion() {
    const opciones = opcionesCookie(0);
    delete opciones.maxAge;
    return opciones;
  }
}
