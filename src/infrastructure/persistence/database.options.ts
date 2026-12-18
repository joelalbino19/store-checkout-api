import { DataSourceOptions } from 'typeorm';
import { Environment } from '../config/environment';
import { AccountEntity } from './entities/account.entity';
import { CustomerEntity } from './entities/customer.entity';
import { DeliveryEntity } from './entities/delivery.entity';
import { ProductEntity } from './entities/product.entity';
import { SessionEntity } from './entities/session.entity';
import { TransactionEntity } from './entities/transaction.entity';
import { CreateSchema1765800000000 } from './migrations/1765800000000-create-schema';
import { SeedProducts1765800000001 } from './migrations/1765800000001-seed-products';
import { CreateAccounts1765900000000 } from './migrations/1765900000000-create-accounts';
import { SeedAccounts1765900000001 } from './migrations/1765900000001-seed-accounts';
import { AddCustomerIdempotency1766000000000 } from './migrations/1766000000000-add-customer-idempotency';

export const databaseOptions = (environment: Environment): DataSourceOptions => ({
  type: 'postgres',
  url: environment.DATABASE_URL,
  ssl: environment.DATABASE_SSL,
  entities: [
    ProductEntity,
    CustomerEntity,
    TransactionEntity,
    DeliveryEntity,
    AccountEntity,
    SessionEntity,
  ],
  migrations: [
    CreateSchema1765800000000,
    SeedProducts1765800000001,
    CreateAccounts1765900000000,
    SeedAccounts1765900000001,
    AddCustomerIdempotency1766000000000,
  ],
  migrationsRun: true,
  synchronize: false,
});
