import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { IdempotencyState, Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import {
  catchError,
  from,
  map,
  mergeMap,
  Observable,
  of,
  throwError,
} from 'rxjs';
import type { AuthPrincipal } from '../auth/auth.types';
import { PrismaService } from '../database/prisma.service';
import { IDEMPOTENT_KEY } from './idempotent.decorator';

type AuthenticatedRequest = Request & { principal?: AuthPrincipal };

function canonicalize(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? typeof value;
  }
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  const object = value as Record<string, unknown>;
  return `{${Object.keys(object)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalize(object[key])}`)
    .join(',')}}`;
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const enabled = this.reflector.getAllAndOverride<boolean>(IDEMPOTENT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!enabled) return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const response = http.getResponse<Response>();
    const key = request.header('idempotency-key');
    if (!key) return next.handle();
    if (key.length > 255 || key.trim().length === 0) {
      throw new BadRequestException(
        'Idempotency-Key must contain 1 to 255 characters',
      );
    }

    const organizationId = request.principal?.organizationId;
    if (!organizationId) return next.handle();

    const scope = `${request.method}:${request.baseUrl}${request.path}`;
    const requestBody: unknown = request.body;
    const requestHash = createHash('sha256')
      .update(
        canonicalize({
          body: requestBody,
          params: request.params,
          query: request.query,
          userId: request.principal?.userId,
        }),
      )
      .digest('hex');
    const unique = {
      organizationId_scope_key: { organizationId, scope, key },
    } as const;

    await this.prisma.idempotencyRecord.deleteMany({
      where: { organizationId, scope, key, expiresAt: { lt: new Date() } },
    });

    const ttlHours = this.config.get<number>('IDEMPOTENCY_TTL_HOURS', 24);
    let record;
    try {
      record = await this.prisma.idempotencyRecord.create({
        data: {
          organizationId,
          scope,
          key,
          requestHash,
          expiresAt: new Date(Date.now() + ttlHours * 60 * 60 * 1000),
        },
      });
    } catch (error: unknown) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      ) {
        throw error;
      }
      const existing = await this.prisma.idempotencyRecord.findUniqueOrThrow({
        where: unique,
      });
      if (existing.requestHash !== requestHash) {
        throw new ConflictException(
          'Idempotency-Key was already used for a different request',
        );
      }
      if (existing.state === IdempotencyState.PENDING) {
        throw new ConflictException(
          'The matching request is still in progress',
        );
      }
      response.status(existing.responseStatus ?? 200);
      return of(existing.responseBody);
    }

    return next.handle().pipe(
      mergeMap((body: unknown) =>
        from(
          this.prisma.idempotencyRecord.update({
            where: { id: record.id },
            data: {
              state: IdempotencyState.COMPLETED,
              responseStatus: response.statusCode,
              responseBody:
                body === undefined
                  ? Prisma.JsonNull
                  : (body as Prisma.InputJsonValue),
            },
          }),
        ).pipe(map(() => body)),
      ),
      catchError((error: unknown) =>
        from(
          this.prisma.idempotencyRecord.deleteMany({
            where: { id: record.id, state: IdempotencyState.PENDING },
          }),
        ).pipe(mergeMap(() => throwError(() => error))),
      ),
    );
  }
}
