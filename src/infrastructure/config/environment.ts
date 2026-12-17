import { plainToInstance, Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsString, IsUrl, Min, validateSync } from 'class-validator';

export class Environment {
  @IsInt()
  @Min(0)
  PORT: number = 3000;

  @IsString({ each: true })
  @Transform(({ value }) =>
    String(value)
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  CORS_ORIGINS: string[] = [];

  @IsInt()
  @Min(0)
  TRUST_PROXY_HOPS: number = 0;

  @IsString()
  @IsNotEmpty()
  DATABASE_URL: string;

  @IsBoolean()
  @Transform(({ obj }) => obj.DATABASE_SSL === 'true')
  DATABASE_SSL: boolean = false;

  @IsInt()
  @Min(5)
  SESSION_TTL_MINUTES: number = 480;

  @IsBoolean()
  @Transform(({ obj }) => obj.COOKIE_SECURE !== 'false')
  COOKIE_SECURE: boolean = true;

  @IsInt()
  @Min(0)
  BASE_FEE_IN_CENTS: number = 250000;

  @IsInt()
  @Min(0)
  DELIVERY_FEE_IN_CENTS: number = 1200000;

  @IsUrl({ require_tld: false })
  PAYMENT_API_URL: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_PUBLIC_KEY: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_PRIVATE_KEY: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_INTEGRITY_SECRET: string;

  @IsInt()
  @Min(1)
  PAYMENT_TIMEOUT_MS: number = 10000;
}

export const loadEnvironment = (source: NodeJS.ProcessEnv): Environment => {
  const environment = plainToInstance(Environment, source, {
    enableImplicitConversion: true,
    exposeDefaultValues: true,
  });
  const errors = validateSync(environment);
  if (errors.length > 0) {
    const names = errors.map(({ property }) => property).join(', ');
    throw new Error(`Variables de entorno inválidas: ${names}`);
  }
  return environment;
};
