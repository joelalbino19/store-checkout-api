import { err, ok, Result } from 'neverthrow';
import { Customer } from './customer';
import { Delivery, DeliveryAddress } from './delivery';
import { DomainError, domainError } from './domain-error';
import { Payment } from './payment';
import { dispatchUnits, ensureAvailable, Product, releaseUnits, reserveUnits } from './product';
import { Fees, Transaction } from './transaction';

export interface Checkout {
  readonly transaction: Transaction;
  readonly product: Product;
  readonly customer: Customer;
  readonly delivery: Delivery;
}

export interface OpenCheckoutInput {
  readonly transactionId: string;
  readonly deliveryId: string;
  readonly idempotencyKey: string;
  readonly product: Product;
  readonly customer: Customer;
  readonly quantity: number;
  readonly address: DeliveryAddress;
  readonly fees: Fees;
  readonly now: Date;
}

export const openCheckout = (input: OpenCheckoutInput): Result<Checkout, DomainError> =>
  ensureAvailable(input.product, input.quantity).map((product) => {
    const productAmountInCents = product.priceInCents * input.quantity;
    return {
      product,
      customer: input.customer,
      transaction: {
        id: input.transactionId,
        idempotencyKey: input.idempotencyKey,
        productId: product.id,
        customerId: input.customer.id,
        accountId: input.customer.accountId,
        quantity: input.quantity,
        productAmountInCents,
        baseFeeInCents: input.fees.baseFeeInCents,
        deliveryFeeInCents: input.fees.deliveryFeeInCents,
        totalInCents:
          productAmountInCents + input.fees.baseFeeInCents + input.fees.deliveryFeeInCents,
        currency: 'COP',
        status: 'PENDING',
        statusMessage: null,
        paymentId: null,
        cardBrand: null,
        cardLastFour: null,
        createdAt: input.now,
        paymentStartedAt: null,
        finalizedAt: null,
      },
      delivery: {
        ...input.address,
        id: input.deliveryId,
        transactionId: input.transactionId,
        productId: null,
        status: 'PENDING',
      },
    };
  });

export const isAwaitingPayment = ({ transaction }: Checkout): boolean =>
  transaction.status === 'PENDING' && transaction.paymentStartedAt !== null;

export const startPayment =
  (now: Date) =>
  (checkout: Checkout): Result<Checkout, DomainError> =>
    checkout.transaction.paymentStartedAt
      ? err(domainError('PAYMENT_ALREADY_STARTED', 'El pago de esta transacción ya fue iniciado'))
      : reserveUnits(checkout.product, checkout.transaction.quantity).map((product) => ({
          ...checkout,
          product,
          transaction: { ...checkout.transaction, paymentStartedAt: now },
        }));

export const applyPayment =
  (payment: Payment, now: Date) =>
  (checkout: Checkout): Result<Checkout, DomainError> => {
    if (!isAwaitingPayment(checkout)) return ok(checkout);

    const { product, delivery } = checkout;
    const transaction: Transaction = {
      ...checkout.transaction,
      status: payment.status,
      statusMessage: payment.statusMessage,
      paymentId: payment.id ?? checkout.transaction.paymentId,
      cardBrand: payment.cardBrand ?? checkout.transaction.cardBrand,
      cardLastFour: payment.cardLastFour ?? checkout.transaction.cardLastFour,
      finalizedAt: payment.status === 'PENDING' ? null : now,
    };

    switch (payment.status) {
      case 'PENDING':
        return ok({ ...checkout, transaction });
      case 'APPROVED':
        return ok({
          ...checkout,
          transaction,
          product: dispatchUnits(product, transaction.quantity),
          delivery: { ...delivery, productId: product.id, status: 'ASSIGNED' },
        });
      default:
        return ok({
          ...checkout,
          transaction,
          product: releaseUnits(product, transaction.quantity),
          delivery: { ...delivery, status: 'CANCELLED' },
        });
    }
  };

export const changeAddress =
  (changes: Partial<DeliveryAddress>) =>
  (checkout: Checkout): Result<Checkout, DomainError> =>
    checkout.transaction.paymentStartedAt
      ? err(domainError('DELIVERY_LOCKED', 'La entrega no se puede modificar: el pago ya inició'))
      : ok({ ...checkout, delivery: { ...checkout.delivery, ...changes } });
