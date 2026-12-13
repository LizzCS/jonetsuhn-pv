import { Module } from '@nestjs/common';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

import { PrismaModule } from './prisma/prisma.module.js';
import { ArchivosModule } from './common/archivos/archivos.module.js';
import { CategoriaModule } from './categoria/categoria.module.js';
import { UserModule } from './user/user.module.js';
import { EventoModule } from './evento/evento.module.js';
import { HorarioModule } from './horario/horario.module.js';
import { TicketModule } from './ticket/ticket.module.js';
import { PagoModule } from './pago/pago.module.js';
import { ProductoModule } from './producto/producto.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { CorreoModule } from './correo/correo.module.js';
import { ChatModule } from './chat/chat.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    // Límite de peticiones: solo donde se usa @LimitePorMinuto()
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 60 }],
      errorMessage:
        'Hiciste demasiados intentos seguidos. Espera un minuto e intenta de nuevo',
    }),
    PrismaModule,
    CorreoModule,
    ArchivosModule,
    CategoriaModule,
    UserModule,
    EventoModule,
    HorarioModule,
    TicketModule,
    PagoModule,
    ProductoModule,
    AuthModule,
    ChatModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
