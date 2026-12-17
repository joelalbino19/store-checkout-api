import { Column, Entity, PrimaryColumn } from 'typeorm';
import { PaymentStatus } from '../../../domain/payment';
import { Transaction } from '../../../domain/transaction';
import { numericTransformer } from '../numeric.transformer';

@Entity('transactions')
export class TransactionEntity implements Transaction {
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid', { name: 'idempotency_key' })
  idempotencyKey: string;

  @Column('uuid', { name: 'product_id' })
  productId: string;

  @Column('uuid', { name: 'customer_id' })
  customerId: string;

  @Column('uuid', { name: 'account_id', nullable: true })
  accountId: string | null;

  @Column('integer')
  quantity: number;

  @Column('bigint', { name: 'product_amount_in_cents', transformer: numericTransformer })
  productAmountInCents: number;

  @Column('bigint', { name: 'base_fee_in_cents', transformer: numericTransformer })
  baseFeeInCents: number;

  @Column('bigint', { name: 'delivery_fee_in_cents', transformer: numericTransformer })
  deliveryFeeInCents: number;

  @Column('bigint', { name: 'total_in_cents', transformer: numericTransformer })
  totalInCents: number;

  @Column('char', { length: 3 })
  currency: string;

  @Column('varchar')
  status: PaymentStatus;

  @Column('varchar', { name: 'status_message', nullable: true })
  statusMessage: string | null;

  @Column('varchar', { name: 'payment_id', nullable: true })
  paymentId: string | null;

  @Column('varchar', { name: 'card_brand', nullable: true })
  cardBrand: string | null;

  @Column('char', { name: 'card_last_four', length: 4, nullable: true })
  cardLastFour: string | null;

  @Column('timestamptz', { name: 'created_at' })
  createdAt: Date;

  @Column('timestamptz', { name: 'payment_started_at', nullable: true })
  paymentStartedAt: Date | null;

  @Column('timestamptz', { name: 'finalized_at', nullable: true })
  finalizedAt: Date | null;
}
