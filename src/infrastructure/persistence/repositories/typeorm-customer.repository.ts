import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CustomerRepository } from '../../../application/ports/customer.repository';
import { Customer } from '../../../domain/customer';
import { CustomerEntity } from '../entities/customer.entity';

@Injectable()
export class TypeOrmCustomerRepository extends CustomerRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  findById(id: string): Promise<Customer | null> {
    return this.dataSource.manager.findOneBy(CustomerEntity, { id });
  }

  async save(customer: Customer): Promise<Customer> {
    await this.dataSource.manager.upsert(CustomerEntity, customer, ['id']);
    return customer;
  }
}
