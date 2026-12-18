import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MailModule } from '@nestjs/mail';
import { createObserveModule, type ObserveOptions } from '@nestjs/observe';
import { StorageModule } from '@nestjs/storage';
import { ThrottlerGuard, ThrottlerModule, seconds } from '@nestjs/throttler';
import { PrismaModule } from '@odoo/pkg-db';
import { BusModule } from './bus/bus.module';
import { envSchema } from './config/env.schema';
import { HealthModule } from './health/health.module';
import { SessionModule } from './session/session.module';
import { WebModule } from './web/web.module';
import { createMailOptions } from './mail/mail.config';
import { TaxRateVersionModule } from './tax-rate-version/tax-rate-version.module';
import { createStorageOptions } from './storage/storage.config';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

/** Presence gate: validated boot config decides whether the agent reports. */
export function createObserveOptions(config: ConfigService): ObserveOptions {
  const appKey = config.get<string>('OBSERVE_APP_KEY');
  const appSecret = config.get<string>('OBSERVE_APP_SECRET');
  return {
    appKey,
    appSecret,
    enabled: Boolean(appKey && appSecret),
    serviceId: 'app-api',
  };
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    PrismaModule,
    // Authentication must precede Authorization so the global guards run in order.
    AuthenticationModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        session: {
          cookieName: '__Host-sid',
          absoluteTtl: '14d',
          idleTtl: '3d',
          touchInterval: '1m',
          cookie: { secure: true, sameSite: 'lax', path: '/' },
          trustedOrigins: [config.getOrThrow<string>('WEB_ORIGIN')],
        },
      }),
    }),
    AuthorizationModule.forRoot(),
    ObserveModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: createObserveOptions,
    }),
    ThrottlerModule.forRoot([{ ttl: seconds(60), limit: 100 }]),
    MailModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: createMailOptions,
    }),
    StorageModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: createStorageOptions,
    }),
    HealthModule,
    BusModule,
    SessionModule,
    WebModule,
    TaxRateVersionModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
