import {
  BadRequestException,
  createParamDecorator,
  ExecutionContext,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request } from 'express';

const IdempotencyKeyHeader = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  context.switchToHttp().getRequest<Request>().header('Idempotency-Key'),
);

export const IdempotencyKey = () =>
  IdempotencyKeyHeader(
    new ParseUUIDPipe({
      exceptionFactory: () =>
        new BadRequestException('El encabezado Idempotency-Key debe ser un UUID'),
    }),
  );
