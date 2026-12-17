import { Result } from 'neverthrow';
import { Checkout } from '../../domain/checkout';
import { DomainError } from '../../domain/domain-error';
import { Purchase } from '../../domain/purchase';

export type CheckoutChange = (checkout: Checkout) => Result<Checkout, DomainError>;

export abstract class CheckoutRepository {
  abstract create(checkout: Checkout): Promise<Checkout>;
  abstract findById(transactionId: string): Promise<Checkout | null>;
  abstract findByIdempotencyKey(idempotencyKey: string): Promise<Checkout | null>;
  abstract findByDeliveryId(deliveryId: string): Promise<Checkout | null>;
  abstract findPurchases(accountId: string | null, limit: number): Promise<Purchase[]>;
  abstract findIdsAwaitingPayment(startedBefore: Date, limit: number): Promise<string[]>;
  abstract update(
    transactionId: string,
    change: CheckoutChange,
  ): Promise<Result<Checkout, DomainError>>;
}
