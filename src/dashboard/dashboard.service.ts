import { Injectable } from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';

type CalendarDate = { year: number; month: number; day: number };

function dateParts(date: Date, timeZone: string): CalendarDate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: value('year'), month: value('month'), day: value('day') };
}

function timezoneOffset(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return (
    Date.UTC(
      value('year'),
      value('month') - 1,
      value('day'),
      value('hour'),
      value('minute'),
      value('second'),
    ) - date.getTime()
  );
}

function localMidnight(date: CalendarDate, timeZone: string): Date {
  const utc = Date.UTC(date.year, date.month - 1, date.day);
  let result = new Date(utc - timezoneOffset(new Date(utc), timeZone));
  result = new Date(utc - timezoneOffset(result, timeZone));
  return result;
}

function addCalendarDays(date: CalendarDate, days: number): CalendarDate {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function dateKey(date: CalendarDate): string {
  return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(principal: AuthPrincipal) {
    const { timeZone } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: principal.organizationId },
      select: { timeZone: true },
    });
    const today = dateParts(new Date(), timeZone);
    const todayStart = localMidnight(today, timeZone);
    const tomorrowStart = localMidnight(addCalendarDays(today, 1), timeZone);
    const monthStart = localMidnight(
      { year: today.year, month: today.month, day: 1 },
      timeZone,
    );
    const weekFirstDay = addCalendarDays(today, -6);
    const weekStart = localMidnight(weekFirstDay, timeZone);
    const baseVisitWhere = {
      organizationId: principal.organizationId,
      deletedAt: null,
    } as const;

    const [
      activeCustomers,
      todayVisits,
      monthVisits,
      monthCompleted,
      todaySchedule,
      recentCustomers,
      weeklyVisits,
    ] = await Promise.all([
      this.prisma.customer.count({ where: baseVisitWhere }),
      this.prisma.visit.count({
        where: {
          ...baseVisitWhere,
          scheduledAt: { gte: todayStart, lt: tomorrowStart },
        },
      }),
      this.prisma.visit.count({
        where: { ...baseVisitWhere, scheduledAt: { gte: monthStart } },
      }),
      this.prisma.visit.count({
        where: {
          ...baseVisitWhere,
          status: 'COMPLETED',
          completedAt: { gte: monthStart },
        },
      }),
      this.prisma.visit.findMany({
        where: {
          ...baseVisitWhere,
          scheduledAt: { gte: todayStart, lt: tomorrowStart },
        },
        include: {
          customer: { select: { id: true, name: true, address: true } },
          assignedUser: { select: { id: true, displayName: true } },
        },
        orderBy: { scheduledAt: 'asc' },
        take: 8,
      }),
      this.prisma.customer.findMany({
        where: baseVisitWhere,
        select: { id: true, name: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 3,
      }),
      this.prisma.visit.findMany({
        where: {
          ...baseVisitWhere,
          scheduledAt: { gte: weekStart, lt: tomorrowStart },
        },
        select: { scheduledAt: true, status: true },
      }),
    ]);

    const weeklyPerformance = Array.from({ length: 7 }, (_, index) => {
      const calendarDate = addCalendarDays(weekFirstDay, index);
      const start = localMidnight(calendarDate, timeZone);
      const end = localMidnight(addCalendarDays(calendarDate, 1), timeZone);
      const rows = weeklyVisits.filter(
        (visit) =>
          visit.scheduledAt &&
          visit.scheduledAt >= start &&
          visit.scheduledAt < end,
      );
      return {
        date: dateKey(calendarDate),
        total: rows.length,
        completed: rows.filter((visit) => visit.status === 'COMPLETED').length,
      };
    });

    return {
      generatedAt: new Date().toISOString(),
      timeZone,
      metrics: {
        todayVisits,
        activeCustomers,
        monthCompleted,
        monthVisits,
        completionRate:
          monthVisits === 0
            ? 0
            : Math.round((monthCompleted / monthVisits) * 100),
      },
      todaySchedule,
      recentCustomers,
      weeklyPerformance,
    };
  }
}
