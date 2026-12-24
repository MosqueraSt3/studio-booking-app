import { Controller, Delete, ExecutionContext, Get, HttpCode, INestApplication, NotFoundException, Param, Patch } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AuditAction } from '@studio/db';
import { UserRole } from '@studio/types';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { changeDetail } from './audit-detail';
import { AuditController } from './audit.controller';
import { Audit } from './audit.decorator';
import { AuditInterceptor } from './audit.interceptor';
import { AuditService } from './audit.service';

@Controller('things')
class ThingsController {
  @Audit(AuditAction.UPDATE, 'booking')
  @Patch(':id')
  update(@Param('id') id: string) {
    if (id === 'missing') throw new NotFoundException();
    return { id };
  }

  @Audit(AuditAction.DELETE, 'client')
  @Delete(':id')
  @HttpCode(204)
  remove() {}

  @Audit(AuditAction.EXPORT, 'export')
  @Get('exports/:dataset')
  export() {
    return 'csv';
  }

  @Get()
  list() {
    return [];
  }
}

describe('changeDetail', () => {
  it('keeps prices but only the name of personal fields', () => {
    const detail = changeDetail({ notes: 'Ana 300 123 4567', phone: '3001234567', priceCharged: 90000 });
    expect(detail).toEqual({ fields: ['notes', 'phone', 'priceCharged'], values: { priceCharged: 90000 } });
    expect(JSON.stringify(detail)).not.toMatch(/Ana|300/);
  });

  it('does not copy text smuggled into a price', () => {
    expect(changeDetail({ price: 'Ana' })).toEqual({ fields: ['price'] });
  });

  it('is empty without a body', () => {
    expect(changeDetail(undefined)).toBeUndefined();
    expect(changeDetail({})).toBeUndefined();
  });
});

describe('audit log', () => {
  let app: INestApplication;
  let base: string;
  let role: UserRole = UserRole.ADMIN;
  const prisma = {
    auditEvent: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    user: { findUnique: jest.fn() },
    service: { findMany: jest.fn().mockResolvedValue([]) },
    staff: { findMany: jest.fn().mockResolvedValue([]) },
    financialReport: { findMany: jest.fn().mockResolvedValue([]) },
  };

  const recorded = () => prisma.auditEvent.create.mock.calls.map(([arg]) => arg.data);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ThingsController, AuditController],
      providers: [
        AuditService,
        { provide: PrismaService, useValue: prisma },
        { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().user = { id: 'u1', role };
          return true;
        },
      })
      .compile();
    moduleRef.useLogger(false);
    app = moduleRef.createNestApplication();
    await app.listen(0);
    base = await app.getUrl();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  it('records a change with its new price', async () => {
    await fetch(`${base}/things/b1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priceCharged: 90000, notes: 'secreto' }),
    });
    expect(recorded()).toEqual([
      expect.objectContaining({
        action: 'UPDATE',
        entity: 'booking',
        entityId: 'b1',
        detail: { fields: ['priceCharged', 'notes'], values: { priceCharged: 90000 } },
      }),
    ]);
    expect(recorded()[0].ip).toBeTruthy();
  });

  it('records a delete that returns nothing', async () => {
    expect((await fetch(`${base}/things/c1`, { method: 'DELETE' })).status).toBe(204);
    expect(recorded()).toEqual([expect.objectContaining({ action: 'DELETE', entity: 'client', entityId: 'c1' })]);
  });

  it('records which data was exported', async () => {
    await fetch(`${base}/things/exports/clients?from=2026-01-01&to=2026-01-31`);
    expect(recorded()).toEqual([
      expect.objectContaining({ entityId: 'clients', detail: { from: '2026-01-01', to: '2026-01-31' } }),
    ]);
  });

  it('records nothing for failed or unmarked requests', async () => {
    expect((await fetch(`${base}/things/missing`, { method: 'PATCH' })).status).toBe(404);
    await fetch(`${base}/things`);
    expect(recorded()).toEqual([]);
  });

  it('does not break the request when the log cannot be written', async () => {
    prisma.auditEvent.create.mockRejectedValueOnce(new Error('db down'));
    expect((await fetch(`${base}/things/b1`, { method: 'PATCH' })).status).toBe(200);
  });

  it('never stores the email typed in a failed login', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await app.get(AuditService).recordFailedLogin('alguien@example.com', '1.2.3.4');
    expect(recorded()[0].action).toBe('LOGIN_FAILED');
    expect(JSON.stringify(recorded())).not.toContain('alguien');
  });

  it('deletes events older than a year when someone signs in', async () => {
    await app.get(AuditService).recordLogin('u1');
    const { lt } = prisma.auditEvent.deleteMany.mock.calls[0][0].where.createdAt;
    expect(Math.round((Date.now() - lt.getTime()) / 86_400_000)).toBe(365);
  });

  it('is only visible to ADMIN', async () => {
    role = UserRole.STAFF;
    expect((await fetch(`${base}/admin/audit-events`)).status).toBe(403);
    role = UserRole.ADMIN;
    expect((await fetch(`${base}/admin/audit-events`)).status).toBe(200);
  });
});
