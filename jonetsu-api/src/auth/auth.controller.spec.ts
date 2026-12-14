import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { AccesoService } from './acceso.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { VerificacionService } from './verificacion.service.js';

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      // Los endpoints tienen límite por minuto: su guard necesita este módulo
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: {} },
        { provide: VerificacionService, useValue: {} },
        { provide: AccesoService, useValue: {} },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
