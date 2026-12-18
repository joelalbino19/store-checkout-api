import { Injectable } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import { CustomerRepository } from '../../../application/ports/customer.repository';
import { Customer } from '../../../domain/customer';
import { CustomerEntity } from '../entities/customer.entity';

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class TypeOrmCustomerRepository extends CustomerRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  findById(id: string): Promise<Customer | null> {
    return this.dataSource.manager.findOneBy(CustomerEntity, { id });
  }

  findByIdempotencyKey(idempotencyKey: string): Promise<Customer | null> {
    return this.dataSource.manager.findOneBy(CustomerEntity, { idempotencyKey });
  }

  async create(customer: Customer, idempotencyKey: string): Promise<Customer> {
    try {
      await this.dataSource.manager.insert(CustomerEntity, { ...customer, idempotencyKey });
      return customer;
    } catch (error) {
      const isRepeated =
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === UNIQUE_VIOLATION;
      const existing = isRepeated ? await this.findByIdempotencyKey(idempotencyKey) : null;
      if (existing) return existing;
      throw error;
    }
  }

  async save(customer: Customer): Promise<Customer> {
    await this.dataSource.manager.upsert(CustomerEntity, customer, ['id']);
    return customer;
  }
}
