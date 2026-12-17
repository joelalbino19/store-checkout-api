import { HttpException, HttpStatus } from '@nestjs/common';
import { ResultAsync } from 'neverthrow';
import { DomainError, DomainErrorCode } from '../../domain/domain-error';

const STATUS_BY_CODE: Record<DomainErrorCode, HttpStatus> = {
  UNAUTHENTICATED: HttpStatus.UNAUTHORIZED,
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  PRODUCT_NOT_FOUND: HttpStatus.NOT_FOUND,
  CUSTOMER_NOT_FOUND: HttpStatus.NOT_FOUND,
  DELIVERY_NOT_FOUND: HttpStatus.NOT_FOUND,
  TRANSACTION_NOT_FOUND: HttpStatus.NOT_FOUND,
  OUT_OF_STOCK: HttpStatus.CONFLICT,
  IDEMPOTENCY_CONFLICT: HttpStatus.CONFLICT,
  PAYMENT_ALREADY_STARTED: HttpStatus.CONFLICT,
  DELIVERY_LOCKED: HttpStatus.CONFLICT,
  PAYMENT_REJECTED: HttpStatus.BAD_GATEWAY,
  PAYMENT_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
};

export const unwrap = async <T>(result: ResultAsync<T, DomainError>): Promise<T> =>
  result.match(
    (value) => value,
    ({ code, message }) => {
      const statusCode = STATUS_BY_CODE[code];
      throw new HttpException({ statusCode, code, message }, statusCode);
    },
  );
