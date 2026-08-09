import { BadRequestException } from '@nestjs/common';
import {
  decodeCursor,
  encodeCursor,
  toCursorPage,
} from '../src/common/pagination/cursor';

describe('cursor pagination', () => {
  const first = '11111111-1111-4111-8111-111111111111';
  const second = '22222222-2222-4222-8222-222222222222';

  it('round-trips a UUID cursor', () => {
    expect(decodeCursor(encodeCursor(first))).toBe(first);
  });

  it('rejects invalid cursors', () => {
    expect(() => decodeCursor('not-a-cursor')).toThrow(BadRequestException);
  });

  it('returns a next cursor only when another row exists', () => {
    const page = toCursorPage([{ id: first }, { id: second }], 1);
    expect(page.data).toEqual([{ id: first }]);
    expect(page.page.hasMore).toBe(true);
    expect(decodeCursor(page.page.nextCursor ?? undefined)).toBe(first);
  });
});
