import { BadRequestException } from '@nestjs/common';
import type { AuthPrincipal } from '../src/common/auth/auth.types';
import type { PrismaService } from '../src/common/database/prisma.service';
import { ReportsService } from '../src/reports/reports.service';

describe('ReportsService', () => {
  const principal: AuthPrincipal = {
    organizationId: '11111111-1111-4111-8111-111111111111',
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'demo@example.com',
    displayName: 'Demo User',
    roles: ['Admin'],
    permissions: ['customers.read', 'visits.read'],
  };

  it('rejects inverted date ranges before querying PostgreSQL', async () => {
    const service = new ReportsService({} as PrismaService);

    await expect(
      service.overview(principal, {
        from: '2026-09-01T00:00:00.000Z',
        to: '2026-08-01T00:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
