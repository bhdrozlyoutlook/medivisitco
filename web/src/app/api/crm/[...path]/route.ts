import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { crmDevelopmentContext } from '@/lib/crm-development-context';

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const customersPath =
    path[0] === 'customers' &&
    (path.length <= 2 ||
      (path.length === 3 &&
        ['profile', 'notes', 'attachments', 'contacts'].includes(path[2])) ||
      (path.length === 4 &&
        ['notes', 'attachments', 'contacts'].includes(path[2])) ||
      (path.length === 5 &&
        path[2] === 'attachments' &&
        path[4] === 'content'));
  const visitsPath =
    path[0] === 'visits' &&
    path.length <= 3 &&
    (path.length < 3 ||
      path[2] === 'start' ||
      path[2] === 'complete' ||
      path[2] === 'result');
  const dashboardPath =
    path[0] === 'dashboard' && path[1] === 'overview' && path.length === 2;
  const reportsPath =
    path[0] === 'reports' && path[1] === 'overview' && path.length === 2;
  const identityPath =
    (path[0] === 'users' || path[0] === 'roles') && path.length <= 2;
  const settingsPath =
    path[0] === 'settings' && path[1] === 'organization' && path.length === 2;
  const auditPath = path[0] === 'audit-logs' && path.length === 1;
  const tasksPath =
    path[0] === 'tasks' &&
    path.length <= 3 &&
    (path.length < 3 || path[2] === 'complete' || path[2] === 'reopen');
  const notificationsPath =
    path[0] === 'notifications' &&
    path.length <= 3 &&
    (path.length === 1 ||
      path[1] === 'unread-count' ||
      path[1] === 'read-all' ||
      path[2] === 'read');
  if (
    (!customersPath &&
      !visitsPath &&
      !dashboardPath &&
      !reportsPath &&
      !identityPath &&
      !settingsPath &&
      !auditPath &&
      !tasksPath &&
      !notificationsPath) ||
    path.some((part) => !/^[a-z0-9-]+$/i.test(part))
  ) {
    return NextResponse.json(
      { message: 'Geçersiz CRM yolu.' },
      { status: 400 },
    );
  }

  const identity = crmDevelopmentContext();
  const baseUrl = process.env.API_BASE_URL ?? 'http://localhost:3000';
  const target = new URL(`/v1/${path.join('/')}`, baseUrl);
  target.search = request.nextUrl.search;
  const body =
    request.method === 'GET' || request.method === 'DELETE'
      ? undefined
      : await request.arrayBuffer();
  const contentType = request.headers.get('content-type');

  const upstream = await fetch(target, {
    method: request.method,
    headers: {
      'x-organization-id': identity.organizationId,
      'x-user-id': identity.userId,
      ...(request.method === 'POST'
        ? {
            'idempotency-key':
              request.headers.get('idempotency-key') ?? randomUUID(),
          }
        : {}),
      ...(body && contentType ? { 'content-type': contentType } : {}),
    },
    body,
    cache: 'no-store',
  }).catch(() => null);

  if (!upstream) {
    return NextResponse.json(
      {
        message:
          "CRM API erişilebilir değil. Backend'in 3000 portunda çalıştığını kontrol edin.",
      },
      { status: 502 },
    );
  }
  const responseBody =
    upstream.status === 204 ? null : await upstream.arrayBuffer();
  const responseHeaders = new Headers();
  for (const name of [
    'content-type',
    'content-disposition',
    'cache-control',
    'x-content-type-options',
  ]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  return new NextResponse(responseBody, {
    status: upstream.status,
    headers: upstream.status === 204 ? undefined : responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
