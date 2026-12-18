import { err, ok } from 'neverthrow';
import { DataSource, IsNull, LessThan, Not, QueryFailedError } from 'typeorm';
import { startPayment } from '../../src/domain/checkout';
import { domainError } from '../../src/domain/domain-error';
import { AccountEntity } from '../../src/infrastructure/persistence/entities/account.entity';
import { CustomerEntity } from '../../src/infrastructure/persistence/entities/customer.entity';
import { DeliveryEntity } from '../../src/infrastructure/persistence/entities/delivery.entity';
import { ProductEntity } from '../../src/infrastructure/persistence/entities/product.entity';
import { SessionEntity } from '../../src/infrastructure/persistence/entities/session.entity';
import { TransactionEntity } from '../../src/infrastructure/persistence/entities/transaction.entity';
import { numericTransformer } from '../../src/infrastructure/persistence/numeric.transformer';
import { TypeOrmAccountRepository } from '../../src/infrastructure/persistence/repositories/typeorm-account.repository';
import { TypeOrmCheckoutRepository } from '../../src/infrastructure/persistence/repositories/typeorm-checkout.repository';
import { TypeOrmCustomerRepository } from '../../src/infrastructure/persistence/repositories/typeorm-customer.repository';
import { TypeOrmProductRepository } from '../../src/infrastructure/persistence/repositories/typeorm-product.repository';
import { account, checkout, customer, NOW, product } from '../support/fixtures';

const stored = checkout();
const session = { tokenHash: 'hash', accountId: account.id, expiresAt: NOW };
const rows = new Map<unknown, unknown>([
  [AccountEntity, account],
  [SessionEntity, session],
  [ProductEntity, stored.product],
  [CustomerEntity, stored.customer],
  [TransactionEntity, stored.transaction],
  [DeliveryEntity, stored.delivery],
]);

const reader = () =>
  jest.fn<Promise<unknown>, [unknown, unknown?]>(async (entity) => rows.get(entity));

const setup = () => {
  const manager = {
    delete: jest.fn(),
    find: jest.fn<Promise<unknown[]>, [unknown, unknown?]>(async (entity) => [rows.get(entity)]),
    findBy: jest.fn(async (entity: unknown) => [rows.get(entity)]),
    findOne: reader(),
    findOneBy: reader(),
    findOneByOrFail: reader(),
    findOneOrFail: reader(),
    insert: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
  };
  const dataSource = {
    manager,
    transaction: async (work: (transactional: typeof manager) => unknown) => work(manager),
  } as unknown as DataSource;
  return { manager, dataSource, checkouts: new TypeOrmCheckoutRepository(dataSource) };
};

const uniqueViolation = () =>
  new QueryFailedError('INSERT', [], Object.assign(new Error('duplicate'), { code: '23505' }));

describe('TypeOrmProductRepository', () => {
  it('reads products', async () => {
    const products = new TypeOrmProductRepository(setup().dataSource);

    expect(await products.findAll()).toEqual([product]);
    expect(await products.findById(product.id)).toEqual(product);
  });

  it('converts bigint columns to numbers', () => {
    expect(numericTransformer.from('100000')).toBe(100000);
    expect(numericTransformer.to(100000)).toBe(100000);
  });
});

describe('TypeOrmAccountRepository', () => {
  it('finds the account of a valid session', async () => {
    const { dataSource, manager } = setup();
    const accounts = new TypeOrmAccountRepository(dataSource);

    expect(await accounts.findByEmail(account.email)).toEqual(account);
    expect(await accounts.findBySession('hash', NOW)).toEqual(account);
    manager.findOneBy.mockResolvedValueOnce(null);
    expect(await accounts.findBySession('expired', NOW)).toBeNull();
  });

  it('cleans expired sessions when opening a new one', async () => {
    const { dataSource, manager } = setup();
    const accounts = new TypeOrmAccountRepository(dataSource);
    await accounts.openSession(session, NOW);
    await accounts.closeSession('hash');

    expect(manager.insert).toHaveBeenCalledWith(SessionEntity, session);
    expect(manager.delete.mock.calls).toEqual([
      [SessionEntity, { expiresAt: LessThan(NOW) }],
      [SessionEntity, { tokenHash: 'hash' }],
    ]);
  });
});

describe('TypeOrmCustomerRepository', () => {
  it('reads and saves customers', async () => {
    const { dataSource, manager } = setup();
    const customers = new TypeOrmCustomerRepository(dataSource);

    expect(await customers.findById(customer.id)).toEqual(customer);
    expect(await customers.save(customer)).toEqual(customer);
    expect(manager.upsert).toHaveBeenCalledWith(CustomerEntity, customer, ['id']);
  });

  it('registers a customer once per idempotency key', async () => {
    const { dataSource, manager } = setup();
    const customers = new TypeOrmCustomerRepository(dataSource);

    expect(await customers.create(customer, 'clave')).toEqual(customer);
    expect(manager.insert).toHaveBeenCalledWith(CustomerEntity, {
      ...customer,
      idempotencyKey: 'clave',
    });
    expect(await customers.findByIdempotencyKey('clave')).toEqual(stored.customer);
    expect(manager.findOneBy).toHaveBeenCalledWith(CustomerEntity, { idempotencyKey: 'clave' });

    manager.insert.mockRejectedValueOnce(uniqueViolation());
    expect(await customers.create({ ...customer, id: 'otro' }, 'clave')).toEqual(stored.customer);

    manager.insert.mockRejectedValueOnce(uniqueViolation());
    manager.findOneBy.mockResolvedValueOnce(null);
    await expect(customers.create(customer, 'clave')).rejects.toThrow('duplicate');
    manager.insert.mockRejectedValueOnce(new Error('sin conexión'));
    await expect(customers.create(customer, 'clave')).rejects.toThrow('sin conexión');
  });
});

describe('TypeOrmCheckoutRepository', () => {
  it('inserts the transaction with its delivery', async () => {
    const { checkouts, manager } = setup();

    expect(await checkouts.create(stored)).toBe(stored);
    expect(manager.insert.mock.calls).toEqual([
      [TransactionEntity, stored.transaction],
      [DeliveryEntity, stored.delivery],
    ]);
  });

  it('returns the existing checkout when the idempotency key was just used', async () => {
    const { checkouts, manager } = setup();
    manager.insert.mockRejectedValueOnce(uniqueViolation());

    expect(await checkouts.create(stored)).toEqual(stored);
  });

  it('propagates other database errors', async () => {
    const { checkouts, manager } = setup();
    manager.insert.mockRejectedValueOnce(new Error('sin conexión'));

    await expect(checkouts.create(stored)).rejects.toThrow('sin conexión');
  });

  it('finds checkouts by transaction and by delivery', async () => {
    const { checkouts, manager } = setup();

    expect(await checkouts.findById(stored.transaction.id)).toEqual(stored);
    expect(await checkouts.findByDeliveryId(stored.delivery.id)).toEqual(stored);

    manager.findOneBy.mockResolvedValue(null);
    expect(await checkouts.findById('missing')).toBeNull();
    expect(await checkouts.findByDeliveryId('missing')).toBeNull();
  });

  it('lists the purchases of one account or of all of them', async () => {
    const { checkouts, manager } = setup();
    const { transaction, product } = stored;
    const started = { paymentStartedAt: Not(IsNull()) };

    expect(await checkouts.findPurchases(account.id, 5)).toEqual([
      { transaction, product, buyerName: account.fullName },
    ]);
    manager.findBy.mockResolvedValueOnce([product]).mockResolvedValueOnce([]);
    expect(await checkouts.findPurchases(null, 5)).toEqual([
      { transaction, product, buyerName: null },
    ]);
    expect(manager.find.mock.calls.map(([, options]) => options)).toEqual([
      expect.objectContaining({ where: { ...started, accountId: account.id } }),
      expect.objectContaining({ where: started }),
    ]);
  });

  it('lists the transactions awaiting payment', async () => {
    const { checkouts } = setup();

    expect(await checkouts.findIdsAwaitingPayment(NOW, 5)).toEqual([stored.transaction.id]);
  });

  it('locks the transaction and the product and saves the change', async () => {
    const { checkouts, manager } = setup();
    const result = await checkouts.update(stored.transaction.id, startPayment(NOW));
    const locked = expect.objectContaining({ lock: { mode: 'pessimistic_write' } });

    expect(result.isOk()).toBe(true);
    expect(manager.findOne).toHaveBeenCalledWith(TransactionEntity, locked);
    expect(manager.findOneOrFail).toHaveBeenCalledWith(ProductEntity, locked);
    expect(manager.update).toHaveBeenCalledWith(ProductEntity, product.id, {
      stock: 3,
      reserved: 2,
    });
  });

  it('does not write when the change fails or leaves everything the same', async () => {
    const { checkouts, manager } = setup();

    await checkouts.update('id', () => err(domainError('OUT_OF_STOCK', 'Sin unidades')));
    await checkouts.update('id', (current) => ok(current));
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('fails to update a missing transaction', async () => {
    const { checkouts, manager } = setup();
    manager.findOne.mockResolvedValueOnce(null);

    const result = await checkouts.update('missing', startPayment(NOW));
    expect(result._unsafeUnwrapErr().code).toBe('TRANSACTION_NOT_FOUND');
  });
});
