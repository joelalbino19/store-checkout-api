export type PaymentStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

export interface Payment {
  readonly id: string | null;
  readonly status: PaymentStatus;
  readonly statusMessage: string | null;
  readonly cardBrand: string | null;
  readonly cardLastFour: string | null;
}

export const failedPayment = (statusMessage: string): Payment => ({
  id: null,
  status: 'ERROR',
  statusMessage,
  cardBrand: null,
  cardLastFour: null,
});
