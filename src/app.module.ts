import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AuthGuard } from './common/auth/auth.guard';
import { AuthModule } from './common/auth/auth.module';
import { AuthorizationGuard } from './common/auth/authorization.guard';
import { validateEnvironment } from './common/config/environment';
import { PrismaExceptionFilter } from './common/database/prisma-exception.filter';
import { PrismaModule } from './common/database/prisma.module';
import { IdempotencyInterceptor } from './common/idempotency/idempotency.interceptor';
import { IdempotencyModule } from './common/idempotency/idempotency.module';
import { CustomersModule } from './customers/customers.module';
import { HealthModule } from './health/health.module';
import { IdentityModule } from './identity/identity.module';
import { MeModule } from './me/me.module';
import { VisitsModule } from './visits/visits.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnvironment,
    }),
    PrismaModule,
    AuthModule,
    IdempotencyModule,
    HealthModule,
    MeModule,
    IdentityModule,
    CustomersModule,
    VisitsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: AuthorizationGuard },
    { provide: APP_INTERCEPTOR, useExisting: IdempotencyInterceptor },
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
})
export class AppModule {}
