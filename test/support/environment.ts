export const testEnvironment = {
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  CORS_ORIGINS: 'http://localhost:5173, https://store.test',
  BASE_FEE_IN_CENTS: '1000',
  DELIVERY_FEE_IN_CENTS: '5000',
  PAYMENT_API_URL: 'https://gateway.test/v1',
  PAYMENT_PUBLIC_KEY: 'public-key',
  PAYMENT_PRIVATE_KEY: 'private-key',
  PAYMENT_INTEGRITY_SECRET: 'integrity-secret',
};
