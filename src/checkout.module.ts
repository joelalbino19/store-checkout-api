import { Module } from '@nestjs/common';
import { applicationProviders } from './application.providers';
import { CheckoutController } from './infrastructure/http/controllers/checkout.controller';
import { CustomersController } from './infrastructure/http/controllers/customers.controller';
import { DeliveriesController } from './infrastructure/http/controllers/deliveries.controller';
import { HealthController } from './infrastructure/http/controllers/health.controller';
import { ProductsController } from './infrastructure/http/controllers/products.controller';
import { SessionController } from './infrastructure/http/controllers/session.controller';
import { TransactionsController } from './infrastructure/http/controllers/transactions.controller';
import { PaymentReconciler } from './infrastructure/system/payment-reconciler';

@Module({
  controllers: [
    SessionController,
    ProductsController,
    CustomersController,
    DeliveriesController,
    CheckoutController,
    TransactionsController,
    HealthController,
  ],
  providers: [...applicationProviders, PaymentReconciler],
})
export class CheckoutModule {}
