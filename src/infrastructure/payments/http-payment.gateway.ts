import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ResultAsync } from 'neverthrow';
import {
  ChargeRequest,
  PaymentGateway,
  PaymentLookup,
  PaymentSetup,
} from '../../application/ports/payment.gateway';
import { DomainError, domainError } from '../../domain/domain-error';
import { Payment, PaymentStatus } from '../../domain/payment';
import { Environment } from '../config/environment';

interface RemoteConsent {
  acceptance_token: string;
  permalink: string;
}

interface RemoteMerchant {
  presigned_acceptance: RemoteConsent;
  presigned_personal_data_auth: RemoteConsent;
}

interface RemotePayment {
  id: string;
  status: string;
  status_message: string | null;
  payment_method?: { extra?: { brand?: string; last_four?: string } };
}

interface RemoteError {
  error?: { messages?: unknown };
}

class GatewayFailure extends Error {
  constructor(
    readonly status: number,
    readonly detail: string | null,
  ) {
    super(`La pasarela respondió ${status}`);
  }
}

const STATUSES: readonly string[] = [
  'PENDING',
  'APPROVED',
  'DECLINED',
  'VOIDED',
  'ERROR',
] satisfies PaymentStatus[];

const isStatus = (status: string): status is PaymentStatus => STATUSES.includes(status);

const toPayment = (remote: RemotePayment): Payment => ({
  id: remote.id,
  status: isStatus(remote.status) ? remote.status : 'PENDING',
  statusMessage: remote.status_message ?? null,
  cardBrand: remote.payment_method?.extra?.brand ?? null,
  cardLastFour: remote.payment_method?.extra?.last_four ?? null,
});

const firstMessage = (messages: unknown): string | null => {
  if (typeof messages === 'string') return messages;
  if (typeof messages !== 'object' || messages === null) return null;
  return Object.values(messages).map(firstMessage).find(Boolean) ?? null;
};

const toConsent = ({ acceptance_token, permalink }: RemoteConsent) => ({
  token: acceptance_token,
  permalink,
});

@Injectable()
export class HttpPaymentGateway extends PaymentGateway {
  private readonly logger = new Logger(HttpPaymentGateway.name);

  constructor(private readonly environment: Environment) {
    super();
  }

  getSetup(): ResultAsync<PaymentSetup, DomainError> {
    const { PAYMENT_API_URL, PAYMENT_PUBLIC_KEY } = this.environment;
    return this.request<RemoteMerchant>(`/merchants/${PAYMENT_PUBLIC_KEY}`).map((merchant) => ({
      publicKey: PAYMENT_PUBLIC_KEY,
      tokenizationUrl: `${PAYMENT_API_URL}/tokens/cards`,
      terms: toConsent(merchant.presigned_acceptance),
      personalData: toConsent(merchant.presigned_personal_data_auth),
    }));
  }

  charge(request: ChargeRequest): ResultAsync<Payment, DomainError> {
    return this.request<RemotePayment>('/transactions', {
      acceptance_token: request.termsToken,
      accept_personal_auth: request.personalDataToken,
      amount_in_cents: request.amountInCents,
      currency: request.currency,
      customer_email: request.customerEmail,
      reference: request.reference,
      signature: this.sign(request),
      payment_method: {
        type: 'CARD',
        token: request.cardToken,
        installments: request.installments,
      },
    }).map(toPayment);
  }

  find({ paymentId, reference }: PaymentLookup): ResultAsync<Payment | null, DomainError> {
    return paymentId
      ? this.request<RemotePayment>(`/transactions/${encodeURIComponent(paymentId)}`).map(toPayment)
      : this.request<RemotePayment[]>(
          `/transactions?reference=${encodeURIComponent(reference)}`,
        ).map(([payment]) => (payment ? toPayment(payment) : null));
  }

  private sign({ reference, amountInCents, currency }: ChargeRequest): string {
    return createHash('sha256')
      .update(`${reference}${amountInCents}${currency}${this.environment.PAYMENT_INTEGRITY_SECRET}`)
      .digest('hex');
  }

  private request<T>(path: string, body?: object): ResultAsync<T, DomainError> {
    return ResultAsync.fromPromise(this.send<T>(path, body), (error) => this.toDomainError(error));
  }

  private async send<T>(path: string, body?: object): Promise<T> {
    const response = await fetch(`${this.environment.PAYMENT_API_URL}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${this.environment.PAYMENT_PRIVATE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(this.environment.PAYMENT_TIMEOUT_MS),
    });
    if (!response.ok) {
      const { error } = (await response.json().catch(() => ({}))) as RemoteError;
      const detail = firstMessage(error?.messages);
      throw new GatewayFailure(response.status, detail);
    }
    const { data } = (await response.json()) as { data: T };
    return data;
  }

  private toDomainError(error: unknown): DomainError {
    const reason = error instanceof Error ? error.message : 'error desconocido';
    this.logger.warn(`Falló la solicitud a la pasarela: ${reason}`);
    return error instanceof GatewayFailure && error.status < 500
      ? domainError('PAYMENT_REJECTED', error.detail ?? 'La pasarela rechazó la solicitud de pago')
      : domainError('PAYMENT_UNAVAILABLE', 'La pasarela de pagos no está disponible');
  }
}
