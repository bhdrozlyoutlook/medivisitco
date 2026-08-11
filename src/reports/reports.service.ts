import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, VisitStatus } from '@prisma/client';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';
import { ReportRangeDto } from './dto/report-range.dto';

type DailyTrendRow = { day: string; total: number; completed: number };
type DurationRow = { averageMinutes: number | null };

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(principal: AuthPrincipal, query: ReportRangeDto) {
    const from = new Date(query.from);
    const to = new Date(query.to);
    if (from >= to)
      throw new BadRequestException('from must be earlier than to');
    if (to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000) {
      throw new BadRequestException('Report range cannot exceed 366 days');
    }
    const { timeZone } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: principal.organizationId },
      select: { timeZone: true },
    });
    const visitWhere = {
      organizationId: principal.organizationId,
      deletedAt: null,
      scheduledAt: { gte: from, lt: to },
    } as const;

    const [
      statusGroups,
      activeCustomers,
      reachedCustomers,
      topCustomerGroups,
      teamGroups,
      dailyTrend,
      durationRows,
    ] = await Promise.all([
      this.prisma.visit.groupBy({
        by: ['status'],
        where: visitWhere,
        _count: { id: true },
      }),
      this.prisma.customer.count({
        where: { organizationId: principal.organizationId, deletedAt: null },
      }),
      this.prisma.visit.findMany({
        where: visitWhere,
        distinct: ['customerId'],
        select: { customerId: true },
      }),
      this.prisma.visit.groupBy({
        by: ['customerId'],
        where: visitWhere,
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.prisma.visit.groupBy({
        by: ['assignedUserId', 'status'],
        where: { ...visitWhere, assignedUserId: { not: null } },
        _count: { id: true },
      }),
      this.prisma.$queryRaw<DailyTrendRow[]>(Prisma.sql`
        SELECT
          TO_CHAR(DATE_TRUNC('day', "scheduled_at" AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS "day",
          COUNT(*)::int AS "total",
          COUNT(*) FILTER (WHERE "status" = 'COMPLETED'::"VisitStatus")::int AS "completed"
        FROM "visits"
        WHERE "organization_id" = ${principal.organizationId}::uuid
          AND "deleted_at" IS NULL
          AND "scheduled_at" >= ${from}
          AND "scheduled_at" < ${to}
        GROUP BY 1
        ORDER BY 1 ASC
      `),
      this.prisma.$queryRaw<DurationRow[]>(Prisma.sql`
        SELECT AVG(EXTRACT(EPOCH FROM ("completed_at" - "started_at")) / 60)::float8 AS "averageMinutes"
        FROM "visits"
        WHERE "organization_id" = ${principal.organizationId}::uuid
          AND "deleted_at" IS NULL
          AND "status" = 'COMPLETED'::"VisitStatus"
          AND "scheduled_at" >= ${from}
          AND "scheduled_at" < ${to}
          AND "started_at" IS NOT NULL
          AND "completed_at" IS NOT NULL
      `),
    ]);

    const customerIds = topCustomerGroups.map(({ customerId }) => customerId);
    const userIds = [
      ...new Set(
        teamGroups.flatMap(({ assignedUserId }) =>
          assignedUserId ? [assignedUserId] : [],
        ),
      ),
    ];
    const [customers, users] = await Promise.all([
      this.prisma.customer.findMany({
        where: {
          organizationId: principal.organizationId,
          id: { in: customerIds },
        },
        select: { id: true, name: true },
      }),
      this.prisma.user.findMany({
        where: {
          organizationId: principal.organizationId,
          id: { in: userIds },
        },
        select: { id: true, displayName: true },
      }),
    ]);

    const statusDistribution = Object.fromEntries(
      Object.values(VisitStatus).map((status) => [status, 0]),
    ) as Record<VisitStatus, number>;
    for (const group of statusGroups) {
      statusDistribution[group.status] = group._count.id;
    }
    const totalVisits = Object.values(statusDistribution).reduce(
      (total, count) => total + count,
      0,
    );
    const completedVisits = statusDistribution.COMPLETED;

    const teamMap = new Map<
      string,
      { userId: string; displayName: string; total: number; completed: number }
    >();
    for (const group of teamGroups) {
      if (!group.assignedUserId) continue;
      const current = teamMap.get(group.assignedUserId) ?? {
        userId: group.assignedUserId,
        displayName:
          users.find(({ id }) => id === group.assignedUserId)?.displayName ??
          'Silinmiş kullanıcı',
        total: 0,
        completed: 0,
      };
      current.total += group._count.id;
      if (group.status === VisitStatus.COMPLETED) {
        current.completed += group._count.id;
      }
      teamMap.set(group.assignedUserId, current);
    }

    return {
      range: { from: from.toISOString(), to: to.toISOString(), timeZone },
      metrics: {
        totalVisits,
        completedVisits,
        completionRate:
          totalVisits === 0
            ? 0
            : Math.round((completedVisits / totalVisits) * 100),
        activeCustomers,
        reachedCustomers: reachedCustomers.length,
        averageDurationMinutes: Math.round(
          durationRows[0]?.averageMinutes ?? 0,
        ),
      },
      statusDistribution,
      dailyTrend,
      topCustomers: topCustomerGroups.map((group) => ({
        customerId: group.customerId,
        name:
          customers.find(({ id }) => id === group.customerId)?.name ??
          'Silinmiş müşteri',
        visitCount: group._count.id,
      })),
      teamPerformance: [...teamMap.values()]
        .map((item) => ({
          ...item,
          completionRate:
            item.total === 0
              ? 0
              : Math.round((item.completed / item.total) * 100),
        }))
        .sort((left, right) => right.completed - left.completed),
    };
  }
}
