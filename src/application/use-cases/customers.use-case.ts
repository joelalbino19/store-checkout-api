import { err, ok, okAsync, Result, ResultAsync } from 'neverthrow';
import { Account, owns } from '../../domain/account';
import { Customer, CustomerData } from '../../domain/customer';
import { DomainError, domainError } from '../../domain/domain-error';
import { findOrFail } from '../find-or-fail';
import { CustomerRepository } from '../ports/customer.repository';
import { IdGenerator } from '../ports/system';

export class CustomersUseCase {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly ids: IdGenerator,
  ) {}

  register(
    account: Account,
    data: CustomerData,
    idempotencyKey: string,
  ): ResultAsync<Customer, DomainError> {
    return ResultAsync.fromSafePromise(this.customers.findByIdempotencyKey(idempotencyKey))
      .andThen((existing) =>
        existing
          ? okAsync(existing)
          : ResultAsync.fromSafePromise(
              this.customers.create(
                { ...data, id: this.ids.next(), accountId: account.id },
                idempotencyKey,
              ),
            ),
      )
      .andThen((customer) => this.ensureSameRequest(account, data, customer));
  }

  get(account: Account, id: string): ResultAsync<Customer, DomainError> {
    return findOrFail(
      this.customers.findById(id),
      domainError('CUSTOMER_NOT_FOUND', 'El cliente no existe'),
      (customer) => owns(account, customer),
    );
  }

  private ensureSameRequest(
    account: Account,
    { fullName, email, phone }: CustomerData,
    customer: Customer,
  ): Result<Customer, DomainError> {
    return owns(account, customer) &&
      customer.fullName === fullName &&
      customer.email === email &&
      customer.phone === phone
      ? ok(customer)
      : err(
          domainError(
            'IDEMPOTENCY_CONFLICT',
            'La clave de idempotencia ya se usó con otra solicitud',
          ),
        );
  }

  update(
    account: Account,
    id: string,
    changes: Partial<CustomerData>,
  ): ResultAsync<Customer, DomainError> {
    return this.get(account, id).andThen((customer) =>
      ResultAsync.fromSafePromise(this.customers.save({ ...customer, ...changes })),
    );
  }
}
