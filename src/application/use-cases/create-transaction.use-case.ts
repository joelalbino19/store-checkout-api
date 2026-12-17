import { err, ok, Result, ResultAsync } from 'neverthrow';
import { Account, feesFor, owns } from '../../domain/account';
import { Checkout, openCheckout } from '../../domain/checkout';
import { DeliveryAddress } from '../../domain/delivery';
import { DomainError, domainError } from '../../domain/domain-error';
import { Fees } from '../../domain/transaction';
import { CheckoutRepository } from '../ports/checkout.repository';
import { Clock, IdGenerator } from '../ports/system';
import { CustomersUseCase } from './customers.use-case';
import { ProductsUseCase } from './products.use-case';

export interface CreateTransactionCommand {
  readonly account: Account;
  readonly idempotencyKey: string;
  readonly productId: string;
  readonly customerId: string;
  readonly quantity: number;
  readonly address: DeliveryAddress;
}

export class CreateTransactionUseCase {
  constructor(
    private readonly checkouts: CheckoutRepository,
    private readonly products: ProductsUseCase,
    private readonly customers: CustomersUseCase,
    private readonly fees: Fees,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  execute(command: CreateTransactionCommand): ResultAsync<Checkout, DomainError> {
    return ResultAsync.fromSafePromise(this.checkouts.findByIdempotencyKey(command.idempotencyKey))
      .andThen((existing) => (existing ? ok(existing) : this.open(command)))
      .andThen((checkout) => this.ensureSameRequest(checkout, command));
  }

  private open(command: CreateTransactionCommand): ResultAsync<Checkout, DomainError> {
    return ResultAsync.combine([
      this.products.get(command.productId),
      this.customers.get(command.account, command.customerId),
    ])
      .andThen(([product, customer]) =>
        openCheckout({
          transactionId: this.ids.next(),
          deliveryId: this.ids.next(),
          idempotencyKey: command.idempotencyKey,
          product,
          customer,
          quantity: command.quantity,
          address: command.address,
          fees: feesFor(command.account, this.fees),
          now: this.clock.now(),
        }),
      )
      .andThen((checkout) => ResultAsync.fromSafePromise(this.checkouts.create(checkout)));
  }

  private ensureSameRequest(
    checkout: Checkout,
    { account, productId, customerId, quantity }: CreateTransactionCommand,
  ): Result<Checkout, DomainError> {
    const { transaction } = checkout;
    return owns(account, transaction) &&
      transaction.productId === productId &&
      transaction.customerId === customerId &&
      transaction.quantity === quantity
      ? ok(checkout)
      : err(
          domainError(
            'IDEMPOTENCY_CONFLICT',
            'La clave de idempotencia ya se usó con otra solicitud',
          ),
        );
  }
}
