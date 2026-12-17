import { ResultAsync } from 'neverthrow';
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

  register(account: Account, data: CustomerData): ResultAsync<Customer, DomainError> {
    const customer = { ...data, id: this.ids.next(), accountId: account.id };
    return ResultAsync.fromSafePromise(this.customers.save(customer));
  }

  get(account: Account, id: string): ResultAsync<Customer, DomainError> {
    return findOrFail(
      this.customers.findById(id),
      domainError('CUSTOMER_NOT_FOUND', 'El cliente no existe'),
      (customer) => owns(account, customer),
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
