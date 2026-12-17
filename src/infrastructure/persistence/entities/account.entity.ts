import { Column, Entity, PrimaryColumn } from 'typeorm';
import { AccountCredentials, AccountRole } from '../../../domain/account';

@Entity('accounts')
export class AccountEntity implements AccountCredentials {
  @PrimaryColumn('uuid')
  id: string;

  @Column('varchar')
  email: string;

  @Column('varchar', { name: 'full_name' })
  fullName: string;

  @Column('varchar')
  role: AccountRole;

  @Column('varchar', { name: 'password_hash' })
  passwordHash: string;
}
