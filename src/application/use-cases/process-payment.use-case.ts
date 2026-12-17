import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { Account } from '../../domain/account';
import { applyPayment, Checkout, startPayment } from '../../domain/checkout';
import { DomainError } from '../../domain/domain-error';
import { failedPayment, Payment } from '../../domain/payment';
import { CheckoutRepository } from '../ports/checkout.repository';
import { CardCharge, PaymentGateway } from '../ports/payment.gateway';
import { Clock } from '../ports/system';
import { GetTransactionUseCase } from './get-transaction.use-case';

export interface ProcessPaymentCommand extends CardCharge {
  readonly account: Account;
  readonly transactionId: string;
}

export class ProcessPaymentUseCase {
  constructor(
    private readonly checkouts: CheckoutRepository,
    private readonly gateway: PaymentGateway,
    private readonly getTransaction: GetTransactionUseCase,
    private readonly clock: Clock,
  ) {}

  execute({
    account,
    transactionId,
    ...card
  }: ProcessPaymentCommand): ResultAsync<Checkout, DomainError> {
    return this.getTransaction
      .executeFor(account, transactionId)
      .andThen(
        () => new ResultAsync(this.checkouts.update(transactionId, startPayment(this.clock.now()))),
      )
      .andThen((checkout) => this.charge(checkout, card))
      .orElse((error) =>
        error.code === 'PAYMENT_ALREADY_STARTED'
          ? this.getTransaction.execute(transactionId)
          : errAsync(error),
      );
  }

  private charge(checkout: Checkout, card: CardCharge): ResultAsync<Checkout, DomainError> {
    const { transaction, customer } = checkout;
    return this.gateway
      .charge({
        ...card,
        reference: transaction.id,
        amountInCents: transaction.totalInCents,
        currency: transaction.currency,
        customerEmail: customer.email,
      })
      .orElse((error) =>
        error.code === 'PAYMENT_REJECTED'
          ? okAsync<Payment, DomainError>(failedPayment(error.message))
          : errAsync(error),
      )
      .andThen(
        (payment) =>
          new ResultAsync(
            this.checkouts.update(transaction.id, applyPayment(payment, this.clock.now())),
          ),
      )
      .orElse((error) =>
        error.code === 'PAYMENT_UNAVAILABLE' ? okAsync(checkout) : errAsync(error),
      );
  }
}
