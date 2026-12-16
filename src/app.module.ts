import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CheckoutModule } from './checkout.module';
import { ConfigurationModule } from './infrastructure/config/configuration.module';
import { Environment } from './infrastructure/config/environment';
import { databaseOptions } from './infrastructure/persistence/database.options';

@Module({
  imports: [
    ConfigurationModule,
    TypeOrmModule.forRootAsync({ inject: [Environment], useFactory: databaseOptions }),
    ThrottlerModule.forRoot([{ limit: 120, ttl: 60_000 }]),
    CheckoutModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
