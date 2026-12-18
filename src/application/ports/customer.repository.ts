import { Customer } from '../../domain/customer';

export abstract class CustomerRepository {
  abstract findById(id: string): Promise<Customer | null>;
  abstract findByIdempotencyKey(idempotencyKey: string): Promise<Customer | null>;
  abstract create(customer: Customer, idempotencyKey: string): Promise<Customer>;
  abstract save(customer: Customer): Promise<Customer>;
}
