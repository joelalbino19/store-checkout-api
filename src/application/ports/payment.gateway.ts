import { ResultAsync } from 'neverthrow';
import { DomainError } from '../../domain/domain-error';
import { Payment } from '../../domain/payment';

export interface Consent {
  readonly token: string;
  readonly permalink: string;
}

export interface PaymentSetup {
  readonly publicKey: string;
  readonly tokenizationUrl: string;
  readonly terms: Consent;
  readonly personalData: Consent;
}

export interface CardCharge {
  readonly cardToken: string;
  readonly installments: number;
  readonly termsToken: string;
  readonly personalDataToken: string;
}

export interface ChargeRequest extends CardCharge {
  readonly reference: string;
  readonly amountInCents: number;
  readonly currency: string;
  readonly customerEmail: string;
}

export interface PaymentLookup {
  readonly paymentId: string | null;
  readonly reference: string;
}

export abstract class PaymentGateway {
  abstract getSetup(): ResultAsync<PaymentSetup, DomainError>;
  abstract charge(request: ChargeRequest): ResultAsync<Payment, DomainError>;
  abstract find(lookup: PaymentLookup): ResultAsync<Payment | null, DomainError>;
}
