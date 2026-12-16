import { ResultAsync } from 'neverthrow';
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

  register(data: CustomerData): ResultAsync<Customer, DomainError> {
    return ResultAsync.fromSafePromise(this.customers.save({ ...data, id: this.ids.next() }));
  }

  get(id: string): ResultAsync<Customer, DomainError> {
    return findOrFail(
      this.customers.findById(id),
      domainError('CUSTOMER_NOT_FOUND', 'El cliente no existe'),
    );
  }

  update(id: string, changes: Partial<CustomerData>): ResultAsync<Customer, DomainError> {
    return this.get(id).andThen((customer) =>
      ResultAsync.fromSafePromise(this.customers.save({ ...customer, ...changes })),
    );
  }
}
