import { Column, Entity, PrimaryColumn } from 'typeorm';
import { Customer } from '../../../domain/customer';

@Entity('customers')
export class CustomerEntity implements Customer {
  @PrimaryColumn('uuid')
  id: string;

  @Column('varchar', { name: 'full_name' })
  fullName: string;

  @Column('varchar')
  email: string;

  @Column('varchar')
  phone: string;
}
