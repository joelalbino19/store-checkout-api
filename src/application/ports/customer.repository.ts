import { Customer } from '../../domain/customer';

export abstract class CustomerRepository {
  abstract findById(id: string): Promise<Customer | null>;
  abstract save(customer: Customer): Promise<Customer>;
}
