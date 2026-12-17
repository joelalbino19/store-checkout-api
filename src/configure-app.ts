import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { Environment } from './infrastructure/config/environment';
import { SESSION_COOKIE } from './infrastructure/http/session';

export const configureApp = (app: NestExpressApplication): void => {
  const environment = app.get(Environment);

  app.set('trust proxy', environment.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.enableCors({
    origin: environment.CORS_ORIGINS,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Idempotency-Key'],
  });
  app.useBodyParser('json', { limit: '20kb' });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }),
  );
  app.enableShutdownHooks();

  const document = new DocumentBuilder()
    .setTitle('Store Checkout API')
    .setDescription('Productos, clientes, entregas y transacciones con pago con tarjeta')
    .setVersion('1.0')
    .addCookieAuth(SESSION_COOKIE, undefined, SESSION_COOKIE)
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document));
};
