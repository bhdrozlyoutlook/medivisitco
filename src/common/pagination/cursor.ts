import { BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';

export type CursorPage<T> = {
  data: T[];
  page: { nextCursor: string | null; hasMore: boolean };
};

export function encodeCursor(id: string): string {
  return Buffer.from(JSON.stringify({ id }), 'utf8').toString('base64url');
}

export function decodeCursor(cursor?: string): string | undefined {
  if (!cursor) return undefined;

  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    ) as { id?: unknown };
    if (typeof parsed.id !== 'string' || !isUUID(parsed.id)) throw new Error();
    return parsed.id;
  } catch {
    throw new BadRequestException('Invalid pagination cursor');
  }
}

export function toCursorPage<T extends { id: string }>(
  rows: T[],
  limit: number,
): CursorPage<T> {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  return {
    data,
    page: {
      hasMore,
      nextCursor: hasMore ? encodeCursor(data[data.length - 1].id) : null,
    },
  };
}
