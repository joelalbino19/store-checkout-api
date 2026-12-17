import { errAsync, okAsync } from 'neverthrow';
import { CreateTransactionUseCase } from '../../src/application/use-cases/create-transaction.use-case';
import { CustomersUseCase } from '../../src/application/use-cases/customers.use-case';
import { GetTransactionUseCase } from '../../src/application/use-cases/get-transaction.use-case';
import { ProcessPaymentUseCase } from '../../src/application/use-cases/process-payment.use-case';
import { ProductsUseCase } from '../../src/application/use-cases/products.use-case';
import { ReconcilePaymentsUseCase } from '../../src/application/use-cases/reconcile-payments.use-case';
import { SyncPaymentUseCase } from '../../src/application/use-cases/sync-payment.use-case';
import { SessionsUseCase } from '../../src/application/use-cases/sessions.use-case';
import { Account } from '../../src/domain/account';
import { domainError } from '../../src/domain/domain-error';
import {
  FakeClock,
  FakePaymentGateway,
  InMemoryAccountRepository,
  InMemoryCheckoutRepository,
  InMemoryCustomerRepository,
  InMemoryProductRepository,
  PASSWORD,
  PlainPasswordVerifier,
  rejected,
  SequentialIdGenerator,
  unavailable,
} from '../support/fakes';
import { RandomSessionTokens } from '../../src/infrastructure/system/security.adapters';
import {
  account,
  address,
  customer,
  fees,
  payment,
  premium,
  product,
  uuid,
} from '../support/fixtures';

const MINUTE_MS = 60_000;
const card = {
  cardToken: 'card-token',
  installments: 1,
  termsToken: 'terms-token',
  personalDataToken: 'personal-token',
};

const setup = async () => {
  const products = new InMemoryProductRepository();
  const customers = new InMemoryCustomerRepository();
  const checkouts = new InMemoryCheckoutRepository(products);
  const gateway = new FakePaymentGateway();
  const clock = new FakeClock();
  const ids = new SequentialIdGenerator();
  const getTransaction = new GetTransactionUseCase(checkouts);
  const createTransaction = new CreateTransactionUseCase(
    checkouts,
    new ProductsUseCase(products),
    new CustomersUseCase(customers, ids),
    fees,
    clock,
    ids,
  );
  const processPayment = new ProcessPaymentUseCase(checkouts, gateway, getTransaction, clock);
  const syncPayment = new SyncPaymentUseCase(checkouts, gateway, getTransaction, clock);
  const reconcilePayments = new ReconcilePaymentsUseCase(checkouts, syncPayment, clock);
  await customers.save(customer);

  const command = {
    account,
    idempotencyKey: uuid(500),
    productId: product.id,
    customerId: customer.id,
    quantity: 2,
    address,
  };
  const create = async (overrides: Partial<typeof command> = {}) =>
    createTransaction.execute({ ...command, ...overrides });
  const open = async () => (await create())._unsafeUnwrap().transaction.id;
  const pay = async (transactionId: string, payer: Account = account) =>
    processPayment.execute({ account: payer, transactionId, ...card });
  const stock = () => products.items.get(product.id);

  return {
    checkouts,
    customers,
    gateway,
    clock,
    create,
    open,
    pay,
    syncPayment,
    reconcilePayments,
    stock,
  };
};

describe('CreateTransactionUseCase', () => {
  it('returns the same transaction for a repeated idempotency key', async () => {
    const { create, checkouts } = await setup();
    const first = (await create())._unsafeUnwrap();
    const second = (await create())._unsafeUnwrap();

    expect(second.transaction.id).toBe(first.transaction.id);
    expect(checkouts.items.size).toBe(1);
  });

  it('rejects a reused idempotency key with a different request', async () => {
    const { create } = await setup();
    await create();

    expect((await create({ quantity: 1 }))._unsafeUnwrapErr().code).toBe('IDEMPOTENCY_CONFLICT');
  });

  it.each([
    [{ productId: uuid(999) }, 'PRODUCT_NOT_FOUND'],
    [{ customerId: uuid(999) }, 'CUSTOMER_NOT_FOUND'],
    [{ quantity: 4 }, 'OUT_OF_STOCK'],
  ])('fails with %p', async (overrides, code) => {
    const { create, checkouts } = await setup();

    expect((await create(overrides))._unsafeUnwrapErr().code).toBe(code);
    expect(checkouts.items.size).toBe(0);
  });
});

describe('accounts in the checkout', () => {
  it('gives free delivery to premium accounts', async () => {
    const { create, customers } = await setup();
    await customers.save({ ...customer, id: uuid(910), accountId: premium.id });
    const result = await create({ account: premium, customerId: uuid(910) });

    expect(result._unsafeUnwrap().transaction).toMatchObject({
      accountId: premium.id,
      baseFeeInCents: 1000,
      deliveryFeeInCents: 0,
      totalInCents: 201000,
    });
  });

  it('keeps every purchase private to its account', async () => {
    const { create, open, pay, syncPayment, gateway } = await setup();
    const id = await open();

    expect((await create({ account: premium }))._unsafeUnwrapErr().code).toBe(
      'IDEMPOTENCY_CONFLICT',
    );
    expect(
      (await create({ account: premium, idempotencyKey: uuid(501) }))._unsafeUnwrapErr().code,
    ).toBe('CUSTOMER_NOT_FOUND');
    expect((await pay(id, premium))._unsafeUnwrapErr().code).toBe('TRANSACTION_NOT_FOUND');
    expect((await syncPayment.executeFor(premium, id))._unsafeUnwrapErr().code).toBe(
      'TRANSACTION_NOT_FOUND',
    );
    expect(gateway.charge).not.toHaveBeenCalled();
  });
});

describe('SessionsUseCase', () => {
  const start = () => {
    const accounts = new InMemoryAccountRepository();
    const clock = new FakeClock();
    const sessions = new SessionsUseCase(
      accounts,
      new PlainPasswordVerifier(),
      new RandomSessionTokens(),
      clock,
      { durationInMinutes: 30 },
    );
    return { accounts, clock, sessions };
  };

  it('opens a session without storing its token', async () => {
    const { accounts, sessions } = start();
    const { token } = (await sessions.open(account.email, PASSWORD))._unsafeUnwrap();

    expect((await sessions.authenticate(token))._unsafeUnwrap()).toEqual(account);
    expect([...accounts.sessions.keys()]).not.toContain(token);
  });

  it.each([
    [account.email, 'otra'],
    ['nadie@nodo.test', PASSWORD],
  ])('answers the same for a wrong email or password', async (email, password) => {
    const { sessions } = start();

    expect((await sessions.open(email, password))._unsafeUnwrapErr()).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'El correo o la contraseña no coinciden',
    });
  });

  it('ends when it expires or is closed', async () => {
    const { clock, sessions } = start();
    const { token } = (await sessions.open(account.email, PASSWORD))._unsafeUnwrap();
    clock.advance(31 * MINUTE_MS);
    expect((await sessions.authenticate(token))._unsafeUnwrapErr().code).toBe('UNAUTHENTICATED');

    const { token: second } = (await sessions.open(account.email, PASSWORD))._unsafeUnwrap();
    await sessions.close(second);
    await sessions.close(null);
    expect((await sessions.authenticate(second))._unsafeUnwrapErr().code).toBe('UNAUTHENTICATED');
    expect((await sessions.authenticate(null))._unsafeUnwrapErr().code).toBe('UNAUTHENTICATED');
  });
});

describe('ProcessPaymentUseCase', () => {
  it('charges the total and settles an approved payment', async () => {
    const { open, pay, gateway, stock } = await setup();
    const id = await open();
    const result = (await pay(id))._unsafeUnwrap();

    expect(gateway.charge).toHaveBeenCalledWith({
      ...card,
      reference: id,
      amountInCents: 206000,
      currency: 'COP',
      customerEmail: customer.email,
    });
    expect(result.transaction.status).toBe('APPROVED');
    expect(stock()).toMatchObject({ stock: 1, reserved: 0 });
  });

  it('charges only once when the request is repeated', async () => {
    const { open, pay, gateway } = await setup();
    const id = await open();
    const results = await Promise.all([pay(id), pay(id)]);

    expect(results.every((result) => result.isOk())).toBe(true);
    expect(gateway.charge).toHaveBeenCalledTimes(1);
  });

  it('marks the transaction as failed and releases stock when it is rejected', async () => {
    const { open, pay, gateway, stock } = await setup();
    gateway.failCharge(rejected);
    const { transaction } = (await pay(await open()))._unsafeUnwrap();

    expect(transaction).toMatchObject({ status: 'ERROR', statusMessage: 'Token inválido' });
    expect(stock()).toMatchObject({ stock: 3, reserved: 0 });
  });

  it('keeps the transaction pending when the gateway does not answer', async () => {
    const { open, pay, gateway, stock } = await setup();
    gateway.failCharge(unavailable);
    const { transaction } = (await pay(await open()))._unsafeUnwrap();

    expect(transaction).toMatchObject({ status: 'PENDING', finalizedAt: null });
    expect(stock()).toMatchObject({ stock: 3, reserved: 2 });
  });

  it('propagates other domain errors', async () => {
    const { open, pay, gateway } = await setup();
    gateway.failCharge(domainError('OUT_OF_STOCK', 'Sin unidades'));

    expect((await pay(await open()))._unsafeUnwrapErr().code).toBe('OUT_OF_STOCK');
    expect((await pay(uuid(999)))._unsafeUnwrapErr().code).toBe('TRANSACTION_NOT_FOUND');
  });
});

describe('SyncPaymentUseCase', () => {
  const pending = async () => {
    const context = await setup();
    const id = await context.open();
    context.gateway.failCharge(unavailable);
    await context.pay(id);
    return { ...context, id };
  };

  it('does not query the gateway before the payment starts', async () => {
    const { open, syncPayment, gateway } = await setup();
    const result = await syncPayment.execute(await open());

    expect(result._unsafeUnwrap().transaction.status).toBe('PENDING');
    expect(gateway.find).not.toHaveBeenCalled();
  });

  it('settles with the result found by reference', async () => {
    const { id, syncPayment, gateway } = await pending();
    const result = await syncPayment.execute(id);

    expect(gateway.find).toHaveBeenCalledWith({ paymentId: null, reference: id });
    expect(result._unsafeUnwrap().transaction.status).toBe('APPROVED');
  });

  it('expires a payment that the gateway never registered', async () => {
    const { id, syncPayment, gateway, clock, stock } = await pending();
    gateway.find.mockReturnValue(okAsync(null));

    expect((await syncPayment.execute(id))._unsafeUnwrap().transaction.status).toBe('PENDING');
    clock.advance(6 * MINUTE_MS);
    expect((await syncPayment.execute(id))._unsafeUnwrap().transaction.status).toBe('ERROR');
    expect(stock()).toMatchObject({ stock: 3, reserved: 0 });
  });

  it('keeps the state when the gateway is down and propagates other errors', async () => {
    const { id, syncPayment, gateway } = await pending();
    gateway.find.mockReturnValueOnce(errAsync(unavailable));
    expect((await syncPayment.execute(id))._unsafeUnwrap().transaction.status).toBe('PENDING');

    gateway.find.mockReturnValueOnce(errAsync(rejected));
    expect((await syncPayment.execute(id))._unsafeUnwrapErr().code).toBe('PAYMENT_REJECTED');
  });

  it('reconciles abandoned payments after the grace period', async () => {
    const { reconcilePayments, clock, gateway } = await pending();
    expect(await reconcilePayments.execute()).toBe(0);

    clock.advance(MINUTE_MS);
    gateway.find.mockReturnValueOnce(okAsync(payment({ status: 'PENDING' })));
    expect(await reconcilePayments.execute()).toBe(0);
    expect(await reconcilePayments.execute()).toBe(1);
    expect(await reconcilePayments.execute()).toBe(0);
  });
});
