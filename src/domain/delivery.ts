export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'CANCELLED';

export interface DeliveryAddress {
  readonly addressLine: string;
  readonly city: string;
  readonly region: string;
  readonly postalCode: string | null;
  readonly notes: string | null;
}

export interface Delivery extends DeliveryAddress {
  readonly id: string;
  readonly transactionId: string;
  readonly productId: string | null;
  readonly status: DeliveryStatus;
}
