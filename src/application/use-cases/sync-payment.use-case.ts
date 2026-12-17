import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { Account } from '../../domain/account';
import { applyPayment, Checkout, isAwaitingPayment } from '../../domain/checkout';
import { DomainError } from '../../domain/domain-error';
import { failedPayment, Payment } from '../../domain/payment';
import { CheckoutRepository } from '../ports/checkout.repository';
import { PaymentGateway } from '../ports/payment.gateway';
import { Clock } from '../ports/system';
import { GetTransactionUseCase } from './get-transaction.use-case';

const UNREGISTERED_PAYMENT_TIMEOUT_MS = 5 * 60 * 1000;

export class SyncPaymentUseCase {
  constructor(
    private readonly checkouts: CheckoutRepository,
    private readonly gateway: PaymentGateway,
    private readonly getTransaction: GetTransactionUseCase,
    private readonly clock: Clock,
  ) {}

  execute(transactionId: string): ResultAsync<Checkout, DomainError> {
    return this.getTransaction.execute(transactionId).andThen((checkout) => this.sync(checkout));
  }

  executeFor(account: Account, transactionId: string): ResultAsync<Checkout, DomainError> {
    return this.getTransaction
      .executeFor(account, transactionId)
      .andThen((checkout) => this.sync(checkout));
  }

  private sync(checkout: Checkout): ResultAsync<Checkout, DomainError> {
    return isAwaitingPayment(checkout) ? this.refresh(checkout) : okAsync(checkout);
  }

  private refresh(checkout: Checkout): ResultAsync<Checkout, DomainError> {
    const { id, paymentId } = checkout.transaction;
    return this.gateway
      .find({ paymentId, reference: id })
      .map((payment) => payment ?? this.resolveUnregistered(checkout))
      .andThen((payment) =>
        payment
          ? new ResultAsync(this.checkouts.update(id, applyPayment(payment, this.clock.now())))
          : okAsync(checkout),
      )
      .orElse((error) =>
        error.code === 'PAYMENT_UNAVAILABLE' ? okAsync(checkout) : errAsync(error),
      );
  }

  private resolveUnregistered({ transaction }: Checkout): Payment | null {
    const startedAt = transaction.paymentStartedAt?.getTime() ?? 0;
    return this.clock.now().getTime() - startedAt > UNREGISTERED_PAYMENT_TIMEOUT_MS
      ? failedPayment('La pasarela no registró el pago')
      : null;
  }
}
