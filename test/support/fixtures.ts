import { Account } from '../../src/domain/account';
import { Checkout, openCheckout } from '../../src/domain/checkout';
import { Customer } from '../../src/domain/customer';
import { DeliveryAddress } from '../../src/domain/delivery';
import { Payment } from '../../src/domain/payment';
import { Product } from '../../src/domain/product';
import { Fees } from '../../src/domain/transaction';

export const NOW = new Date('2026-01-15T12:00:00.000Z');

export const uuid = (sequence: number): string =>
  `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`;

export const fees: Fees = { baseFeeInCents: 1000, deliveryFeeInCents: 5000 };

export const product: Product = {
  id: uuid(901),
  model: 'aura',
  name: 'Audífonos',
  description: 'Con cancelación de ruido',
  colorName: 'Rosa',
  colorHex: '#f0b3a6',
  bestSeller: false,
  imageUrl: '/images/headphones.webp',
  priceInCents: 100000,
  stock: 3,
  reserved: 0,
};

export const account: Account = {
  id: uuid(801),
  email: 'cliente@nodo.test',
  fullName: 'Camila Cliente',
  role: 'CUSTOMER',
};

export const premium: Account = {
  id: uuid(802),
  email: 'premium@nodo.test',
  fullName: 'Pablo Premium',
  role: 'PREMIUM',
};

export const admin: Account = {
  id: uuid(803),
  email: 'admin@nodo.test',
  fullName: 'Andrea Admin',
  role: 'ADMIN',
};

export const customer: Customer = {
  id: uuid(902),
  accountId: account.id,
  fullName: 'Ana Gómez',
  email: 'ana@example.com',
  phone: '+573001234567',
};

export const address: DeliveryAddress = {
  addressLine: 'Calle 93 # 11 - 27',
  city: 'Bogotá',
  region: 'Cundinamarca',
  postalCode: null,
  notes: null,
};

export const payment = (overrides: Partial<Payment> = {}): Payment => ({
  id: 'payment-1',
  status: 'APPROVED',
  statusMessage: null,
  cardBrand: 'VISA',
  cardLastFour: '4242',
  ...overrides,
});

export const checkout = (quantity = 2): Checkout =>
  openCheckout({
    transactionId: uuid(903),
    deliveryId: uuid(904),
    idempotencyKey: uuid(905),
    product,
    customer,
    quantity,
    address,
    fees,
    now: NOW,
  })._unsafeUnwrap();
