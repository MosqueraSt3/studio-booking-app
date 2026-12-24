import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { ServicesModule } from './services/services.module';
import { AvailabilityModule } from './availability/availability.module';
import { BookingsModule } from './bookings/bookings.module';
import { ClientsModule } from './clients/clients.module';
import { StatsModule } from './stats/stats.module';
import { StaffModule } from './staff/staff.module';
import { FinanceModule } from './finance/finance.module';
import { ExportsModule } from './exports/exports.module';
import { HealthController } from './health/health.controller';
import { SurveysModule } from './surveys/surveys.module';
import { ContactsModule } from './contacts/contacts.module';
import { AuditModule } from './audit/audit.module';
import { AuditInterceptor } from './audit/audit.interceptor';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 300 }]), // per IP; the studio shares one
    PrismaModule,
    AuthModule,
    ServicesModule,
    AvailabilityModule,
    BookingsModule,
    ClientsModule,
    StatsModule,
    StaffModule,
    FinanceModule,
    ExportsModule,
    SurveysModule,
    ContactsModule,
    AuditModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}
