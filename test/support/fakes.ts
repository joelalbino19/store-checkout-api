import { err, errAsync, okAsync, Result, ResultAsync } from 'neverthrow';
import { AccountRepository, Session } from '../../src/application/ports/account.repository';
import {
  CheckoutChange,
  CheckoutRepository,
} from '../../src/application/ports/checkout.repository';
import { CustomerRepository } from '../../src/application/ports/customer.repository';
import {
  ChargeRequest,
  PaymentGateway,
  PaymentLookup,
  PaymentSetup,
} from '../../src/application/ports/payment.gateway';
import { ProductRepository } from '../../src/application/ports/product.repository';
import { PasswordVerifier } from '../../src/application/ports/security';
import { Clock, IdGenerator } from '../../src/application/ports/system';
import { Account, AccountCredentials } from '../../src/domain/account';
import { Checkout } from '../../src/domain/checkout';
import { Customer } from '../../src/domain/customer';
import { DomainError, domainError } from '../../src/domain/domain-error';
import { Payment } from '../../src/domain/payment';
import { Product } from '../../src/domain/product';
import { Purchase } from '../../src/domain/purchase';
import { account, admin, NOW, payment, premium, product, uuid } from './fixtures';

export const PASSWORD = 'contraseña-correcta';

export class InMemoryAccountRepository extends AccountRepository {
  readonly items = [account, premium, admin];
  readonly sessions = new Map<string, Session>();

  async findByEmail(email: string): Promise<AccountCredentials | null> {
    const found = this.items.find((item) => item.email === email);
    return found ? { ...found, passwordHash: PASSWORD } : null;
  }

  async findBySession(tokenHash: string, now: Date): Promise<Account | null> {
    const session = this.sessions.get(tokenHash);
    return session && session.expiresAt > now
      ? (this.items.find(({ id }) => id === session.accountId) ?? null)
      : null;
  }

  async openSession(session: Session): Promise<void> {
    this.sessions.set(session.tokenHash, session);
  }

  async closeSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }
}

export class PlainPasswordVerifier extends PasswordVerifier {
  async verify(password: string, hash: string | null): Promise<boolean> {
    return password === hash;
  }
}

export class InMemoryProductRepository extends ProductRepository {
  readonly items = new Map<string, Product>([[product.id, product]]);

  async findAll(): Promise<Product[]> {
    return [...this.items.values()];
  }

  async findById(id: string): Promise<Product | null> {
    return this.items.get(id) ?? null;
  }
}

export class InMemoryCustomerRepository extends CustomerRepository {
  readonly items = new Map<string, Customer>();
  readonly keys = new Map<string, string>();

  async findByIdempotencyKey(idempotencyKey: string): Promise<Customer | null> {
    return this.items.get(this.keys.get(idempotencyKey) ?? '') ?? null;
  }

  async create(customer: Customer, idempotencyKey: string): Promise<Customer> {
    this.keys.set(idempotencyKey, customer.id);
    return this.save(customer);
  }

  async findById(id: string): Promise<Customer | null> {
    return this.items.get(id) ?? null;
  }

  async save(customer: Customer): Promise<Customer> {
    this.items.set(customer.id, customer);
    return customer;
  }
}

export class InMemoryCheckoutRepository extends CheckoutRepository {
  readonly items = new Map<string, Checkout>();

  constructor(private readonly products: InMemoryProductRepository) {
    super();
  }

  async create(checkout: Checkout): Promise<Checkout> {
    this.items.set(checkout.transaction.id, checkout);
    return checkout;
  }

  async findById(id: string): Promise<Checkout | null> {
    return this.read(id);
  }

  async findByIdempotencyKey(key: string): Promise<Checkout | null> {
    return this.findWhere(({ transaction }) => transaction.idempotencyKey === key);
  }

  async findByDeliveryId(id: string): Promise<Checkout | null> {
    return this.findWhere(({ delivery }) => delivery.id === id);
  }

  async findPurchases(accountId: string | null, limit: number): Promise<Purchase[]> {
    return [...this.items.values()]
      .filter(({ transaction }) => transaction.paymentStartedAt !== null)
      .filter(({ transaction }) => !accountId || transaction.accountId === accountId)
      .slice(0, limit)
      .map(({ transaction, product }) => ({ transaction, product, buyerName: account.fullName }));
  }

  async findIdsAwaitingPayment(startedBefore: Date, limit: number): Promise<string[]> {
    return [...this.items.values()]
      .map(({ transaction }) => transaction)
      .filter(
        ({ status, paymentStartedAt }) =>
          status === 'PENDING' && paymentStartedAt !== null && paymentStartedAt < startedBefore,
      )
      .slice(0, limit)
      .map(({ id }) => id);
  }

  async update(id: string, change: CheckoutChange): Promise<Result<Checkout, DomainError>> {
    const current = this.read(id);
    if (!current) return err(domainError('TRANSACTION_NOT_FOUND', 'La transacción no existe'));
    return change(current).map((next) => {
      this.items.set(id, next);
      this.products.items.set(next.product.id, next.product);
      return next;
    });
  }

  private read(id: string): Checkout | null {
    const found = this.items.get(id);
    return found
      ? { ...found, product: this.products.items.get(found.product.id) ?? found.product }
      : null;
  }

  private findWhere(matches: (checkout: Checkout) => boolean): Checkout | null {
    const found = [...this.items.values()].find(matches);
    return found ? this.read(found.transaction.id) : null;
  }
}

export const paymentSetup: PaymentSetup = {
  publicKey: 'public-key',
  tokenizationUrl: 'https://gateway.test/tokens/cards',
  terms: { token: 'terms-token', permalink: 'https://gateway.test/terms.pdf' },
  personalData: { token: 'personal-token', permalink: 'https://gateway.test/data.pdf' },
};

export const unavailable = domainError('PAYMENT_UNAVAILABLE', 'Sin conexión');
export const rejected = domainError('PAYMENT_REJECTED', 'Token inválido');

export class FakePaymentGateway extends PaymentGateway {
  getSetup = jest.fn<ResultAsync<PaymentSetup, DomainError>, []>(() => okAsync(paymentSetup));
  charge = jest.fn<ResultAsync<Payment, DomainError>, [ChargeRequest]>(() => okAsync(payment()));
  find = jest.fn<ResultAsync<Payment | null, DomainError>, [PaymentLookup]>(() =>
    okAsync(payment()),
  );

  failCharge(error: DomainError): void {
    this.charge.mockReturnValueOnce(errAsync(error));
  }
}

export class FakeClock extends Clock {
  private current = NOW.getTime();

  now(): Date {
    return new Date(this.current);
  }

  advance(milliseconds: number): void {
    this.current += milliseconds;
  }
}

export class SequentialIdGenerator extends IdGenerator {
  private sequence = 0;

  next(): string {
    this.sequence += 1;
    return uuid(this.sequence);
  }
}
