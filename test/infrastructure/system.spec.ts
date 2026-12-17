import { scryptSync } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { ReconcilePaymentsUseCase } from '../../src/application/use-cases/reconcile-payments.use-case';
import { loadEnvironment } from '../../src/infrastructure/config/environment';
import { databaseOptions } from '../../src/infrastructure/persistence/database.options';
import { PaymentReconciler } from '../../src/infrastructure/system/payment-reconciler';
import {
  RandomSessionTokens,
  ScryptPasswordVerifier,
} from '../../src/infrastructure/system/security.adapters';
import { SystemClock, UuidGenerator } from '../../src/infrastructure/system/system.adapters';
import { testEnvironment } from '../support/environment';

describe('environment', () => {
  it('converts values and applies defaults', () => {
    expect(loadEnvironment({ ...testEnvironment, PORT: '8080' })).toMatchObject({
      PORT: 8080,
      CORS_ORIGINS: ['http://localhost:5173', 'https://store.test'],
      DATABASE_SSL: false,
      SESSION_TTL_MINUTES: 480,
      COOKIE_SECURE: true,
      BASE_FEE_IN_CENTS: 1000,
      PAYMENT_TIMEOUT_MS: 10000,
    });
  });

  it('only allows insecure cookies when asked explicitly', () => {
    const secure = (value: string) =>
      loadEnvironment({ ...testEnvironment, COOKIE_SECURE: value }).COOKIE_SECURE;

    expect(secure('false')).toBe(false);
    expect(secure('')).toBe(true);
  });

  it('names the invalid variables without exposing their values', () => {
    const invalid = { ...testEnvironment, PORT: 'x', PAYMENT_PRIVATE_KEY: '' };

    expect(() => loadEnvironment(invalid)).toThrow(
      'Variables de entorno inválidas: PORT, PAYMENT_PRIVATE_KEY',
    );
  });

  it('builds the database options', () => {
    const environment = loadEnvironment({ ...testEnvironment, DATABASE_SSL: 'true' });

    expect(databaseOptions(environment)).toMatchObject({
      type: 'postgres',
      url: testEnvironment.DATABASE_URL,
      ssl: true,
      synchronize: false,
      migrationsRun: true,
    });
  });
});

describe('system adapters', () => {
  it('provides the current date and unique ids', () => {
    const ids = new UuidGenerator();

    expect(Math.abs(new SystemClock().now().getTime() - Date.now())).toBeLessThan(1000);
    expect(ids.next()).not.toBe(ids.next());
  });
});

describe('security adapters', () => {
  it('verifies passwords against their hash', async () => {
    const passwords = new ScryptPasswordVerifier();
    const salt = Buffer.from('0123456789abcdef');
    const key = scryptSync('secreta', salt, 32, { N: 2 ** 15, r: 8, p: 3, maxmem: 2 ** 26 });
    const hash = `${salt.toString('hex')}:${key.toString('hex')}`;

    expect(await passwords.verify('secreta', hash)).toBe(true);
    expect(await passwords.verify('otra', hash)).toBe(false);
    expect(await passwords.verify('secreta', null)).toBe(false);
  });

  it('creates unpredictable tokens with a stable hash', () => {
    const tokens = new RandomSessionTokens();
    const token = tokens.next();

    expect(token).toHaveLength(43);
    expect(token).not.toBe(tokens.next());
    expect(tokens.hash(token)).toBe(tokens.hash(token));
    expect(tokens.hash(token)).toHaveLength(64);
  });
});

describe('PaymentReconciler', () => {
  const execute = jest.fn<Promise<number>, []>();
  const reconciler = new PaymentReconciler({ execute } as unknown as ReconcilePaymentsUseCase);
  const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
  const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();

  beforeEach(() => jest.clearAllMocks());
  afterAll(() => jest.restoreAllMocks());

  it('runs periodically until shutdown', async () => {
    jest.useFakeTimers();
    execute.mockResolvedValue(0);
    reconciler.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(60_000);
    reconciler.beforeApplicationShutdown();
    await jest.advanceTimersByTimeAsync(60_000);
    jest.useRealTimers();

    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('does not overlap executions', async () => {
    execute.mockResolvedValue(1);
    await Promise.all([reconciler.run(), reconciler.run()]);

    expect(execute).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('logs failures and keeps working', async () => {
    execute.mockRejectedValueOnce(new Error('sin conexión')).mockResolvedValueOnce(0);
    await reconciler.run();
    await reconciler.run();

    expect(error).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledTimes(2);
  });
});
