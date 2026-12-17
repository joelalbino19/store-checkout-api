import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { loadEnvironment } from '../../src/infrastructure/config/environment';
import { HttpPaymentGateway } from '../../src/infrastructure/payments/http-payment.gateway';
import { testEnvironment } from '../support/environment';
import { payment } from '../support/fixtures';

const remotePayment = {
  id: 'payment-1',
  status: 'APPROVED',
  status_message: null,
  payment_method: { extra: { brand: 'VISA', last_four: '4242' } },
};
const charge = {
  cardToken: 'card-token',
  installments: 3,
  termsToken: 'terms-token',
  personalDataToken: 'personal-token',
  reference: 'reference-1',
  amountInCents: 206000,
  currency: 'COP',
  customerEmail: 'ana@example.com',
};

describe('HttpPaymentGateway', () => {
  const gateway = new HttpPaymentGateway(loadEnvironment(testEnvironment));
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  const respond = (status: number, body: unknown) =>
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  beforeEach(() => fetchMock.mockReset());
  afterAll(() => jest.restoreAllMocks());

  it('returns the public setup without private keys', async () => {
    respond(200, {
      data: {
        presigned_acceptance: { acceptance_token: 'terms', permalink: 'terms.pdf' },
        presigned_personal_data_auth: { acceptance_token: 'personal', permalink: 'data.pdf' },
      },
    });

    expect((await gateway.getSetup())._unsafeUnwrap()).toEqual({
      publicKey: 'public-key',
      tokenizationUrl: 'https://gateway.test/v1/tokens/cards',
      terms: { token: 'terms', permalink: 'terms.pdf' },
      personalData: { token: 'personal', permalink: 'data.pdf' },
    });
  });

  it('sends a signed charge', async () => {
    respond(201, { data: remotePayment });
    expect((await gateway.charge(charge))._unsafeUnwrap()).toEqual(payment());

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://gateway.test/v1/transactions');
    expect(options).toMatchObject({
      method: 'POST',
      headers: { Authorization: 'Bearer private-key' },
    });
    expect(JSON.parse(String(options?.body))).toMatchObject({
      amount_in_cents: 206000,
      reference: 'reference-1',
      signature: createHash('sha256').update('reference-1206000COPintegrity-secret').digest('hex'),
      payment_method: { type: 'CARD', token: 'card-token', installments: 3 },
    });
  });

  it('finds a payment by id or by reference', async () => {
    respond(200, { data: remotePayment });
    respond(200, { data: [remotePayment] });
    respond(200, { data: [] });

    const byId = await gateway.find({ paymentId: 'payment-1', reference: 'r' });
    const byReference = await gateway.find({ paymentId: null, reference: 'r' });
    const missing = await gateway.find({ paymentId: null, reference: 'r' });

    expect(byId._unsafeUnwrap()).toEqual(payment());
    expect(byReference._unsafeUnwrap()).toEqual(payment());
    expect(missing._unsafeUnwrap()).toBeNull();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://gateway.test/v1/transactions/payment-1',
      'https://gateway.test/v1/transactions?reference=r',
      'https://gateway.test/v1/transactions?reference=r',
    ]);
  });

  it('treats unknown statuses as a pending payment', async () => {
    respond(200, { data: { id: 'payment-1', status: 'IN_REVIEW' } });
    const result = await gateway.find({ paymentId: 'payment-1', reference: 'r' });

    expect(result._unsafeUnwrap()).toEqual(
      payment({ status: 'PENDING', cardBrand: null, cardLastFour: null }),
    );
  });

  it.each([
    [{ messages: { token: ['Ya fue usado'] } }, 'Ya fue usado'],
    [{ messages: { card: { messages: { token: ['Formato inválido'] } } } }, 'Formato inválido'],
    [{ messages: { token: [] } }, 'La pasarela rechazó la solicitud de pago'],
    [{ type: 'INVALID_ACCESS_TOKEN' }, 'La pasarela rechazó la solicitud de pago'],
  ])('maps the client error %j to a rejected payment', async (error, message) => {
    respond(422, { error });

    expect((await gateway.charge(charge))._unsafeUnwrapErr()).toEqual({
      code: 'PAYMENT_REJECTED',
      message,
    });
  });

  it('maps server and network failures to an unavailable gateway', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 502 }));
    expect((await gateway.charge(charge))._unsafeUnwrapErr().code).toBe('PAYMENT_UNAVAILABLE');

    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect((await gateway.charge(charge))._unsafeUnwrapErr().code).toBe('PAYMENT_UNAVAILABLE');

    fetchMock.mockRejectedValueOnce('desconocido');
    expect((await gateway.charge(charge))._unsafeUnwrapErr().code).toBe('PAYMENT_UNAVAILABLE');
  });
});
