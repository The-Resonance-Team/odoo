import { describe, expect, test } from 'bun:test';

import { assertId, assertOptionalId, pageBounds, ReadInputError } from './read-input';

describe('read input validation', () => {
  test('ids must be positive bigints', () => {
    expect(assertId(7n, 'id')).toBe(7n);
    expect(() => assertId(7, 'id')).toThrow(ReadInputError);
    expect(() => assertId(0n, 'id')).toThrow(ReadInputError);
    expect(assertOptionalId(undefined, 'companyId')).toBeUndefined();
    expect(() => assertOptionalId(null, 'companyId')).toThrow(ReadInputError);
  });

  test('paging is bounded and defaults are explicit', () => {
    expect(pageBounds(undefined, undefined)).toEqual({ limit: 50, offset: 0 });
    expect(pageBounds(10, 20)).toEqual({ limit: 10, offset: 20 });
    expect(() => pageBounds(0, 0)).toThrow(ReadInputError);
    expect(() => pageBounds(201, 0)).toThrow(ReadInputError);
    expect(() => pageBounds(10, -1)).toThrow(ReadInputError);
    expect(() => pageBounds(1.5, 0)).toThrow(ReadInputError);
  });
});
