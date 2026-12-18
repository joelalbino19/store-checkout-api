import { Global, Module } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { errAsync } from 'neverthrow';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AccountRepository } from '../../src/application/ports/account.repository';
import { CheckoutRepository } from '../../src/application/ports/checkout.repository';
import { CustomerRepository } from '../../src/application/ports/customer.repository';
import { PaymentGateway } from '../../src/application/ports/payment.gateway';
import { PasswordVerifier } from '../../src/application/ports/security';
import { ProductRepository } from '../../src/application/ports/product.repository';
import { Account } from '../../src/domain/account';
import { CheckoutModule } from '../../src/checkout.module';
import { configureApp } from '../../src/configure-app';
import { Environment, loadEnvironment } from '../../src/infrastructure/config/environment';
import { testEnvironment } from '../support/environment';
import {
  FakePaymentGateway,
  InMemoryAccountRepository,
  InMemoryCheckoutRepository,
  InMemoryCustomerRepository,
  InMemoryProductRepository,
  PASSWORD,
  paymentSetup,
  PlainPasswordVerifier,
  unavailable,
} from '../support/fakes';
import { account, address, admin, premium, product, uuid } from '../support/fixtures';

@Global()
@Module({
  providers: [
    { provide: Environment, useFactory: () => loadEnvironment(testEnvironment) },
    { provide: DataSource, useValue: { query: async () => [] } },
  ],
  exports: [Environment, DataSource],
})
class TestInfrastructureModule {}

const person = { fullName: ' Ana Gómez ', email: 'ANA@example.com', phone: '+57 300 123 4567' };
const card = {
  cardToken: 'tok_test_123456',
  installments: 1,
  termsToken: 'terms-token',
  personalDataToken: 'personal-token',
};

describe('API', () => {
  let app: NestExpressApplication;
  let gateway: FakePaymentGateway;
  let cookie: string;

  beforeEach(async () => {
    const products = new InMemoryProductRepository();
    gateway = new FakePaymentGateway();
    const module = await Test.createTestingModule({
      imports: [TestInfrastructureModule, ThrottlerModule.forRoot(), CheckoutModule],
    })
      .overrideProvider(AccountRepository)
      .useValue(new InMemoryAccountRepository())
      .overrideProvider(PasswordVerifier)
      .useValue(new PlainPasswordVerifier())
      .overrideProvider(ProductRepository)
      .useValue(products)
      .overrideProvider(CustomerRepository)
      .useValue(new InMemoryCustomerRepository())
      .overrideProvider(CheckoutRepository)
      .useValue(new InMemoryCheckoutRepository(products))
      .overrideProvider(PaymentGateway)
      .useValue(gateway)
      .compile();
    app = module.createNestApplication<NestExpressApplication>({ bodyParser: false });
    configureApp(app);
    await app.init();
    cookie = await login(account);
  });

  afterEach(() => app.close());

  const guest = () => request(app.getHttpServer());
  const login = async ({ email }: Account): Promise<string> => {
    const response = await guest()
      .post('/api/v1/session')
      .send({ email, password: PASSWORD })
      .expect(200);
    return response.get('Set-Cookie')![0].split(';')[0];
  };
  const api = (session = cookie) => request.agent(app.getHttpServer()).set('Cookie', session);
  const registerCustomer = (key = uuid(70), body: object = person) =>
    api().post('/api/v1/customers').set('Idempotency-Key', key).send(body);
  const createCustomer = async () => (await registerCustomer().expect(201)).body;
  const createTransaction = async (quantity = 2) => {
    const { id: customerId } = await createCustomer();
    return api()
      .post('/api/v1/transactions')
      .set('Idempotency-Key', uuid(1))
      .send({
        productId: product.id,
        customerId,
        quantity,
        delivery: { ...address, city: ' Cali ' },
      });
  };

  it('completes the purchase and updates the stock', async () => {
    const { body: created, status } = await createTransaction();
    expect(status).toBe(201);
    expect(created).toMatchObject({
      status: 'PENDING',
      paymentStarted: false,
      amounts: { productInCents: 200000, totalInCents: 206000, currency: 'COP' },
      delivery: { city: 'Cali', status: 'PENDING' },
    });
    const path = `/api/v1/transactions/${created.id}`;

    const { body: paid } = await api().post(`${path}/payment`).send(card).expect(200);
    expect(paid).toMatchObject({
      status: 'APPROVED',
      card: { brand: 'VISA', lastFour: '4242' },
      delivery: { status: 'ASSIGNED', productId: product.id },
    });

    const { body: synced } = await api().post(`${path}/sync`).expect(200);
    await api().get(path).expect(200, synced);
    await api()
      .get(`/api/v1/products/${product.id}/stock`)
      .expect(200, { productId: product.id, availableUnits: 1 });
  });

  it('opens and closes a session with a protected cookie', async () => {
    const response = await guest()
      .post('/api/v1/session')
      .send({ email: ' CLIENTE@nodo.test', password: PASSWORD })
      .expect(200, { account });
    const header = response.get('Set-Cookie')![0];
    expect(header).toContain('HttpOnly');
    expect(header).toContain('Secure');
    expect(header).toContain('SameSite=Strict');

    const session = header.split(';')[0];
    await api(session).get('/api/v1/session').expect(200, { account });
    await api(session).delete('/api/v1/session').expect(200, { account: null });
    await api(session).get('/api/v1/session').expect(200, { account: null });
    await guest().get('/api/v1/session').expect(200, { account: null });
  });

  it('rejects wrong credentials', async () => {
    const { body } = await guest()
      .post('/api/v1/session')
      .send({ email: account.email, password: 'otra' })
      .expect(401);
    expect(body.code).toBe('INVALID_CREDENTIALS');
    await guest().post('/api/v1/session').send({ email: account.email }).expect(400);
  });

  it.each([
    ['get', 'checkout/setup'],
    ['post', 'customers'],
    ['get', `customers/${uuid(1)}`],
    ['patch', `customers/${uuid(1)}`],
    ['get', 'transactions'],
    ['post', 'transactions'],
    ['get', `transactions/${uuid(1)}`],
    ['post', `transactions/${uuid(1)}/payment`],
    ['post', `transactions/${uuid(1)}/sync`],
    ['get', `deliveries/${uuid(1)}`],
    ['patch', `deliveries/${uuid(1)}`],
  ] as const)('requires a session to %s %s', async (method, path) => {
    const { body } = await guest()[method](`/api/v1/${path}`).expect(401);
    expect(body.code).toBe('UNAUTHENTICATED');
  });

  it('keeps the data of each account private and lets the admin see a summary', async () => {
    const { body: created } = await createTransaction();
    await api().post(`/api/v1/transactions/${created.id}/payment`).send(card).expect(200);
    const others = [await login(premium), await login(admin)];
    for (const session of others) {
      await api(session).get(`/api/v1/transactions/${created.id}`).expect(404);
      await api(session).get(`/api/v1/customers/${created.customerId}`).expect(404);
      await api(session).get(`/api/v1/deliveries/${created.delivery.id}`).expect(404);
    }

    const { body: own } = await api().get('/api/v1/transactions').expect(200);
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({
      id: created.id,
      status: 'APPROVED',
      quantity: 2,
      totalInCents: 206000,
      buyerName: account.fullName,
      product: { id: product.id },
    });
    await api(others[0]).get('/api/v1/transactions').expect(200, []);
    const { body: all } = await api(others[1]).get('/api/v1/transactions').expect(200);
    expect(all).toEqual(own);
    expect(JSON.stringify(all)).not.toContain(address.addressLine);
  });

  it('lists products and returns their detail', async () => {
    const { body: list } = await guest().get('/api/v1/products').expect(200);
    const { body: detail } = await guest().get(`/api/v1/products/${product.id}`).expect(200);

    expect(list).toEqual([detail]);
    expect(detail).toMatchObject({
      model: 'aura',
      color: { name: 'Rosa', hex: '#f0b3a6' },
      bestSeller: false,
      availableUnits: 3,
      priceInCents: 100000,
    });
    expect(detail).not.toHaveProperty('reserved');
  });

  it('registers a customer once per idempotency key', async () => {
    const [first, second] = await Promise.all([registerCustomer(), registerCustomer()]);

    expect(second.body.id).toBe(first.body.id);
    expect((await registerCustomer(uuid(70), { ...person, phone: '3109998877' })).status).toBe(409);
    expect((await registerCustomer(uuid(72))).body.id).not.toBe(first.body.id);
  });

  it('masks the personal data of customers', async () => {
    const created = await createCustomer();
    const path = `/api/v1/customers/${created.id}`;
    expect(created).toMatchObject({
      fullName: 'Ana Gómez',
      email: 'a***@example.com',
      phone: '***4567',
    });

    await api().get(path).expect(200, created);
    const { body } = await api().patch(path).send({ fullName: 'Ana María' }).expect(200);
    expect(body).toEqual({ ...created, fullName: 'Ana María' });
  });

  it('updates the delivery until the payment starts', async () => {
    const { body: created } = await createTransaction();
    const path = `/api/v1/deliveries/${created.delivery.id}`;

    const { body } = await api().patch(path).send({ notes: 'Portería' }).expect(200);
    expect(body).toMatchObject({ notes: 'Portería', city: 'Cali' });
    await api().get(path).expect(200, body);

    await api().post(`/api/v1/transactions/${created.id}/payment`).send(card).expect(200);
    const { body: locked } = await api().patch(path).send({ notes: 'Otra' }).expect(409);
    expect(locked.code).toBe('DELIVERY_LOCKED');
  });

  it('returns the checkout setup or reports that the gateway is down', async () => {
    const path = '/api/v1/checkout/setup';
    const { body } = await api().get(path).expect(200);
    expect(body).toEqual({
      fees: { baseFeeInCents: 1000, deliveryFeeInCents: 5000 },
      payment: paymentSetup,
    });

    const { body: discounted } = await api(await login(premium))
      .get(path)
      .expect(200);
    expect(discounted.fees).toEqual({ baseFeeInCents: 1000, deliveryFeeInCents: 0 });

    gateway.getSetup.mockReturnValueOnce(errAsync(unavailable));
    await api()
      .get(path)
      .expect(503, { statusCode: 503, code: 'PAYMENT_UNAVAILABLE', message: 'Sin conexión' });
  });

  it.each([
    ['customers', 'CUSTOMER_NOT_FOUND'],
    ['products', 'PRODUCT_NOT_FOUND'],
    ['deliveries', 'DELIVERY_NOT_FOUND'],
    ['transactions', 'TRANSACTION_NOT_FOUND'],
  ])('responds 404 for missing %s', async (resource, code) => {
    const { body } = await api()
      .get(`/api/v1/${resource}/${uuid(999)}`)
      .expect(404);
    expect(body.code).toBe(code);
  });

  it('rejects invalid requests', async () => {
    const { body: created } = await createTransaction();
    const { customerId } = created;

    await api().get('/api/v1/products/1').expect(400);
    await api().post('/api/v1/transactions').send({}).expect(400);
    await api()
      .post('/api/v1/transactions')
      .set('Idempotency-Key', uuid(2))
      .send({ productId: product.id, customerId, quantity: 1 })
      .expect(400);
    await registerCustomer(uuid(71), { fullName: 1, email: 1, phone: 'abc' }).expect(400);
    await api().post('/api/v1/customers').send(person).expect(400);
    await api().patch(`/api/v1/customers/${customerId}`).send({ fullName: null }).expect(400);
    await api()
      .post(`/api/v1/transactions/${created.id}/payment`)
      .send({ ...card, number: '4242424242424242' })
      .expect(400);
    expect(gateway.charge).not.toHaveBeenCalled();
  });

  it('responds 409 when there is not enough stock', async () => {
    const { body, status } = await createTransaction(4);

    expect(status).toBe(409);
    expect(body.code).toBe('OUT_OF_STOCK');
  });

  it('applies security headers, CORS and documentation', async () => {
    const health = () => api().get('/api/v1/health');
    const { headers } = await health()
      .set('Origin', 'https://store.test')
      .expect(200, { status: 'ok' });

    expect(headers).toMatchObject({
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'access-control-allow-origin': 'https://store.test',
    });
    expect(headers).toHaveProperty('strict-transport-security');
    expect(headers).not.toHaveProperty('x-powered-by');

    const { headers: foreign } = await health().set('Origin', 'https://evil.test');
    expect(foreign).not.toHaveProperty('access-control-allow-origin');

    const { body } = await api().get('/docs-json').expect(200);
    expect(Object.keys(body.paths)).toContain('/api/v1/transactions/{id}/payment');
  });
});
