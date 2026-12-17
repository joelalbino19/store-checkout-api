export type DomainErrorCode =
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'PRODUCT_NOT_FOUND'
  | 'CUSTOMER_NOT_FOUND'
  | 'DELIVERY_NOT_FOUND'
  | 'TRANSACTION_NOT_FOUND'
  | 'OUT_OF_STOCK'
  | 'IDEMPOTENCY_CONFLICT'
  | 'PAYMENT_ALREADY_STARTED'
  | 'DELIVERY_LOCKED'
  | 'PAYMENT_REJECTED'
  | 'PAYMENT_UNAVAILABLE';

export interface DomainError {
  readonly code: DomainErrorCode;
  readonly message: string;
}

export const domainError = (code: DomainErrorCode, message: string): DomainError => ({
  code,
  message,
});
