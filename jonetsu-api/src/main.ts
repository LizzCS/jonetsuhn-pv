import 'dotenv/config';

import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module.js';
import { PrismaErrorFilter } from './common/prisma-error.filter.js';
import { validacionDto } from './common/validacion.pipe.js';
import cookieParser from 'cookie-parser';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Detrás de un proxy (Render, Railway, Nginx…) la IP real viene en
  // X-Forwarded-For. TRUST_PROXY=1 hace que el límite de peticiones use esa
  // IP y no la del proxy (que sería la misma para todos).
  if (process.env.TRUST_PROXY) {
    app.set('trust proxy', Number(process.env.TRUST_PROXY) || true);
  }

  app.use(cookieParser());

  // Orígenes del frontend separados por coma (FRONTEND_URL en .env)
  const origenes = (process.env.FRONTEND_URL ?? 'http://localhost:3001')
    .split(',')
    .map((origen) => origen.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origenes,
    credentials: true,
  });

  app.useGlobalPipes(validacionDto);
  app.useGlobalFilters(
    new PrismaErrorFilter(app.get(HttpAdapterHost).httpAdapter),
  );

  // Documentación Swagger en /api (solo fuera de producción).
  // Para probar endpoints protegidos: ejecutar POST /auth/login desde la
  // misma página; el navegador guarda la cookie access_token y la envía sola.
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Jonetsu API')
      .setDescription('Endpoints del backend de Jonetsu')
      .setVersion('1.0')
      .addCookieAuth('access_token')
      .addCookieAuth(
        'ticket_token',
        { type: 'apiKey', in: 'cookie' },
        'invitado',
      )
      .build();

    SwaggerModule.setup('api', app, () =>
      SwaggerModule.createDocument(app, config),
    );
  }

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
