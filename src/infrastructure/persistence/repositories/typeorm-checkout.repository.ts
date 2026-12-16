import { Injectable } from '@nestjs/common';
import { err, Result } from 'neverthrow';
import { DataSource, EntityManager, LessThan, QueryFailedError } from 'typeorm';
import { CheckoutChange, CheckoutRepository } from '../../../application/ports/checkout.repository';
import { Checkout } from '../../../domain/checkout';
import { DomainError, domainError } from '../../../domain/domain-error';
import { Transaction } from '../../../domain/transaction';
import { CustomerEntity } from '../entities/customer.entity';
import { DeliveryEntity } from '../entities/delivery.entity';
import { ProductEntity } from '../entities/product.entity';
import { TransactionEntity } from '../entities/transaction.entity';

const UNIQUE_VIOLATION = '23505';
const LOCK = { mode: 'pessimistic_write' } as const;

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof QueryFailedError &&
  (error.driverError as { code?: string }).code === UNIQUE_VIOLATION;

@Injectable()
export class TypeOrmCheckoutRepository extends CheckoutRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async create(checkout: Checkout): Promise<Checkout> {
    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.insert(TransactionEntity, checkout.transaction);
        await manager.insert(DeliveryEntity, checkout.delivery);
      });
      return checkout;
    } catch (error) {
      const existing = isUniqueViolation(error)
        ? await this.findByIdempotencyKey(checkout.transaction.idempotencyKey)
        : null;
      if (existing) return existing;
      throw error;
    }
  }

  findById(id: string): Promise<Checkout | null> {
    return this.findByTransaction({ id });
  }

  findByIdempotencyKey(idempotencyKey: string): Promise<Checkout | null> {
    return this.findByTransaction({ idempotencyKey });
  }

  async findByDeliveryId(id: string): Promise<Checkout | null> {
    const delivery = await this.dataSource.manager.findOneBy(DeliveryEntity, { id });
    return delivery && this.findById(delivery.transactionId);
  }

  async findIdsAwaitingPayment(startedBefore: Date, limit: number): Promise<string[]> {
    const transactions = await this.dataSource.manager.find(TransactionEntity, {
      select: { id: true },
      where: { status: 'PENDING', paymentStartedAt: LessThan(startedBefore) },
      order: { paymentStartedAt: 'ASC' },
      take: limit,
    });
    return transactions.map(({ id }) => id);
  }

  update(id: string, change: CheckoutChange): Promise<Result<Checkout, DomainError>> {
    return this.dataSource.transaction(async (manager) => {
      const transaction = await manager.findOne(TransactionEntity, { where: { id }, lock: LOCK });
      if (!transaction) {
        return err(domainError('TRANSACTION_NOT_FOUND', 'La transacción no existe'));
      }
      const current = await this.load(manager, transaction, true);
      const result = change(current);
      if (result.isOk() && result.value !== current) await this.persist(manager, result.value);
      return result;
    });
  }

  private async findByTransaction(
    where: Partial<Pick<Transaction, 'id' | 'idempotencyKey'>>,
  ): Promise<Checkout | null> {
    const { manager } = this.dataSource;
    const transaction = await manager.findOneBy(TransactionEntity, where);
    return transaction && this.load(manager, transaction, false);
  }

  private async load(
    manager: EntityManager,
    transaction: Transaction,
    lockProduct: boolean,
  ): Promise<Checkout> {
    const product = await manager.findOneOrFail(ProductEntity, {
      where: { id: transaction.productId },
      ...(lockProduct && { lock: LOCK }),
    });
    const customer = await manager.findOneByOrFail(CustomerEntity, { id: transaction.customerId });
    const delivery = await manager.findOneByOrFail(DeliveryEntity, {
      transactionId: transaction.id,
    });
    return { transaction, product, customer, delivery };
  }

  private async persist(
    manager: EntityManager,
    { transaction, product, delivery }: Checkout,
  ): Promise<void> {
    await manager.update(TransactionEntity, transaction.id, transaction);
    await manager.update(DeliveryEntity, delivery.id, delivery);
    await manager.update(ProductEntity, product.id, {
      stock: product.stock,
      reserved: product.reserved,
    });
  }
}
