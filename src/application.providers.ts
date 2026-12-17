import { Provider } from '@nestjs/common';
import { AccountRepository } from './application/ports/account.repository';
import { CheckoutRepository } from './application/ports/checkout.repository';
import { CustomerRepository } from './application/ports/customer.repository';
import { PaymentGateway } from './application/ports/payment.gateway';
import { ProductRepository } from './application/ports/product.repository';
import { PasswordVerifier, SessionTokens } from './application/ports/security';
import { Clock, IdGenerator } from './application/ports/system';
import { CreateTransactionUseCase } from './application/use-cases/create-transaction.use-case';
import { CustomersUseCase } from './application/use-cases/customers.use-case';
import { DeliveriesUseCase } from './application/use-cases/deliveries.use-case';
import { GetCheckoutSetupUseCase } from './application/use-cases/get-checkout-setup.use-case';
import { GetTransactionUseCase } from './application/use-cases/get-transaction.use-case';
import { ListPurchasesUseCase } from './application/use-cases/list-purchases.use-case';
import { ProcessPaymentUseCase } from './application/use-cases/process-payment.use-case';
import { ProductsUseCase } from './application/use-cases/products.use-case';
import { ReconcilePaymentsUseCase } from './application/use-cases/reconcile-payments.use-case';
import { SessionPolicy, SessionsUseCase } from './application/use-cases/sessions.use-case';
import { SyncPaymentUseCase } from './application/use-cases/sync-payment.use-case';
import { Fees } from './domain/transaction';
import { Environment } from './infrastructure/config/environment';
import { HttpPaymentGateway } from './infrastructure/payments/http-payment.gateway';
import { TypeOrmAccountRepository } from './infrastructure/persistence/repositories/typeorm-account.repository';
import { TypeOrmCheckoutRepository } from './infrastructure/persistence/repositories/typeorm-checkout.repository';
import { TypeOrmCustomerRepository } from './infrastructure/persistence/repositories/typeorm-customer.repository';
import { TypeOrmProductRepository } from './infrastructure/persistence/repositories/typeorm-product.repository';
import {
  RandomSessionTokens,
  ScryptPasswordVerifier,
} from './infrastructure/system/security.adapters';
import { SystemClock, UuidGenerator } from './infrastructure/system/system.adapters';

const FEES = Symbol('FEES');
const SESSION_POLICY = Symbol('SESSION_POLICY');

type Token<T> = (abstract new (...args: never[]) => T) | symbol;

const useCase = <T, D extends unknown[]>(
  target: new (...dependencies: D) => T,
  ...inject: { [K in keyof D]: Token<D[K]> }
): Provider => ({
  provide: target,
  useFactory: (...dependencies: D) => new target(...dependencies),
  inject,
});

const adapters: Provider[] = [
  { provide: AccountRepository, useClass: TypeOrmAccountRepository },
  { provide: PasswordVerifier, useClass: ScryptPasswordVerifier },
  { provide: SessionTokens, useClass: RandomSessionTokens },
  {
    provide: SESSION_POLICY,
    inject: [Environment],
    useFactory: (environment: Environment): SessionPolicy => ({
      durationInMinutes: environment.SESSION_TTL_MINUTES,
    }),
  },
  { provide: ProductRepository, useClass: TypeOrmProductRepository },
  { provide: CustomerRepository, useClass: TypeOrmCustomerRepository },
  { provide: CheckoutRepository, useClass: TypeOrmCheckoutRepository },
  { provide: PaymentGateway, useClass: HttpPaymentGateway },
  { provide: Clock, useClass: SystemClock },
  { provide: IdGenerator, useClass: UuidGenerator },
  {
    provide: FEES,
    inject: [Environment],
    useFactory: (environment: Environment): Fees => ({
      baseFeeInCents: environment.BASE_FEE_IN_CENTS,
      deliveryFeeInCents: environment.DELIVERY_FEE_IN_CENTS,
    }),
  },
];

const useCases: Provider[] = [
  useCase(
    SessionsUseCase,
    AccountRepository,
    PasswordVerifier,
    SessionTokens,
    Clock,
    SESSION_POLICY,
  ),
  useCase(ListPurchasesUseCase, CheckoutRepository),
  useCase(ProductsUseCase, ProductRepository),
  useCase(CustomersUseCase, CustomerRepository, IdGenerator),
  useCase(DeliveriesUseCase, CheckoutRepository),
  useCase(GetCheckoutSetupUseCase, PaymentGateway, FEES),
  useCase(GetTransactionUseCase, CheckoutRepository),
  useCase(
    CreateTransactionUseCase,
    CheckoutRepository,
    ProductsUseCase,
    CustomersUseCase,
    FEES,
    Clock,
    IdGenerator,
  ),
  useCase(ProcessPaymentUseCase, CheckoutRepository, PaymentGateway, GetTransactionUseCase, Clock),
  useCase(SyncPaymentUseCase, CheckoutRepository, PaymentGateway, GetTransactionUseCase, Clock),
  useCase(ReconcilePaymentsUseCase, CheckoutRepository, SyncPaymentUseCase, Clock),
];

export const applicationProviders: Provider[] = [...adapters, ...useCases];
