import { Owned } from './account';
import { PaymentStatus } from './payment';

export interface Fees {
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
}

export interface Transaction extends Fees, Owned {
  readonly id: string;
  readonly idempotencyKey: string;
  readonly productId: string;
  readonly customerId: string;
  readonly quantity: number;
  readonly productAmountInCents: number;
  readonly totalInCents: number;
  readonly currency: string;
  readonly status: PaymentStatus;
  readonly statusMessage: string | null;
  readonly paymentId: string | null;
  readonly cardBrand: string | null;
  readonly cardLastFour: string | null;
  readonly createdAt: Date;
  readonly paymentStartedAt: Date | null;
  readonly finalizedAt: Date | null;
}
