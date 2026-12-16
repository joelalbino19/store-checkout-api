import { Column, Entity, PrimaryColumn } from 'typeorm';
import { Delivery, DeliveryStatus } from '../../../domain/delivery';

@Entity('deliveries')
export class DeliveryEntity implements Delivery {
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid', { name: 'transaction_id' })
  transactionId: string;

  @Column('uuid', { name: 'product_id', nullable: true })
  productId: string | null;

  @Column('varchar')
  status: DeliveryStatus;

  @Column('varchar', { name: 'address_line' })
  addressLine: string;

  @Column('varchar')
  city: string;

  @Column('varchar')
  region: string;

  @Column('varchar', { name: 'postal_code', nullable: true })
  postalCode: string | null;

  @Column('varchar', { nullable: true })
  notes: string | null;
}
