import { applyPayment, changeAddress, openCheckout, startPayment } from '../../src/domain/checkout';
import { PaymentStatus } from '../../src/domain/payment';
import { availableUnits } from '../../src/domain/product';
import { address, checkout, customer, fees, NOW, payment, product } from '../support/fixtures';

const started = () => startPayment(NOW)(checkout())._unsafeUnwrap();

describe('checkout', () => {
  it('opens a pending transaction with the calculated total', () => {
    const { transaction, delivery } = checkout(2);

    expect(transaction).toMatchObject({
      status: 'PENDING',
      productAmountInCents: 200000,
      totalInCents: 206000,
      paymentStartedAt: null,
    });
    expect(delivery).toMatchObject({ status: 'PENDING', productId: null });
  });

  it('does not open when reserved units leave too little stock', () => {
    const result = openCheckout({
      transactionId: 'transaction',
      deliveryId: 'delivery',
      idempotencyKey: 'key',
      product: { ...product, reserved: 2 },
      customer,
      quantity: 2,
      address,
      fees,
      now: NOW,
    });

    expect(result._unsafeUnwrapErr().code).toBe('OUT_OF_STOCK');
  });

  it('reserves units when the payment starts', () => {
    const { product: reserved, transaction } = started();

    expect(reserved).toMatchObject({ stock: 3, reserved: 2 });
    expect(availableUnits(reserved)).toBe(1);
    expect(transaction.paymentStartedAt).toEqual(NOW);
  });

  it('does not start the same payment twice', () => {
    expect(startPayment(NOW)(started())._unsafeUnwrapErr().code).toBe('PAYMENT_ALREADY_STARTED');
  });

  it('does not start the payment when stock ran out', () => {
    const soldOut = { ...checkout(), product: { ...product, stock: 1 } };

    expect(startPayment(NOW)(soldOut)._unsafeUnwrapErr().code).toBe('OUT_OF_STOCK');
  });

  it('discounts stock and assigns the product when approved', () => {
    const result = applyPayment(payment(), NOW)(started())._unsafeUnwrap();

    expect(result.product).toMatchObject({ stock: 1, reserved: 0 });
    expect(result.delivery).toMatchObject({ status: 'ASSIGNED', productId: product.id });
    expect(result.transaction).toMatchObject({
      status: 'APPROVED',
      paymentId: 'payment-1',
      cardLastFour: '4242',
      finalizedAt: NOW,
    });
  });

  it.each<PaymentStatus>(['DECLINED', 'VOIDED', 'ERROR'])('releases stock when %s', (status) => {
    const result = applyPayment(payment({ status }), NOW)(started())._unsafeUnwrap();

    expect(result.product).toMatchObject({ stock: 3, reserved: 0 });
    expect(result.delivery).toMatchObject({ status: 'CANCELLED', productId: null });
    expect(result.transaction.status).toBe(status);
  });

  it('keeps the reservation while the payment is pending', () => {
    const result = applyPayment(payment({ status: 'PENDING' }), NOW)(started())._unsafeUnwrap();

    expect(result.product.reserved).toBe(2);
    expect(result.transaction).toMatchObject({ paymentId: 'payment-1', finalizedAt: null });
  });

  it('ignores results for a finalized transaction', () => {
    const approved = applyPayment(payment(), NOW)(started())._unsafeUnwrap();
    const repeated = applyPayment(payment({ status: 'DECLINED' }), NOW)(approved);

    expect(repeated._unsafeUnwrap()).toBe(approved);
  });

  it('changes the address only before the payment starts', () => {
    const change = changeAddress({ city: 'Cali' });

    expect(change(checkout())._unsafeUnwrap().delivery).toMatchObject({
      city: 'Cali',
      region: address.region,
    });
    expect(change(started())._unsafeUnwrapErr().code).toBe('DELIVERY_LOCKED');
  });
});
