import { DataSourceOptions } from 'typeorm';
import { Environment } from '../config/environment';
import { CustomerEntity } from './entities/customer.entity';
import { DeliveryEntity } from './entities/delivery.entity';
import { ProductEntity } from './entities/product.entity';
import { TransactionEntity } from './entities/transaction.entity';
import { CreateSchema1765800000000 } from './migrations/1765800000000-create-schema';
import { SeedProducts1765800000001 } from './migrations/1765800000001-seed-products';

export const databaseOptions = (environment: Environment): DataSourceOptions => ({
  type: 'postgres',
  url: environment.DATABASE_URL,
  ssl: environment.DATABASE_SSL,
  entities: [ProductEntity, CustomerEntity, TransactionEntity, DeliveryEntity],
  migrations: [CreateSchema1765800000000, SeedProducts1765800000001],
  migrationsRun: true,
  synchronize: false,
});
