import { describe, expect, test } from 'bun:test';

import { readRelatedOneToManyIds } from '../index';

// odoo/orm/fields.py:759-762 slices every intermediate relational value to its
// first record (`value[name][:1]`) before reading the last field.

describe('readRelatedOneToManyIds', () => {
  test('reads the first record only', () => {
    expect(readRelatedOneToManyIds([[1n, 2n], [3n]])).toEqual([1n, 2n]);
  });

  test('later records never contribute', () => {
    expect(readRelatedOneToManyIds([[1n], [2n, 3n], [4n]])).toEqual([1n]);
  });

  test('no record reads as no ids', () => {
    expect(readRelatedOneToManyIds([])).toEqual([]);
  });

  test('a first record without target ids reads as no ids', () => {
    expect(readRelatedOneToManyIds([[], [1n]])).toEqual([]);
  });

  test('ids are deduplicated in first-seen order like a one2many read', () => {
    expect(readRelatedOneToManyIds([[3n, 1n, 3n, 2n, 1n]])).toEqual([3n, 1n, 2n]);
  });

  test('the input is not mutated', () => {
    const first = [2n, 1n, 2n];
    const input = [first, [3n]];
    readRelatedOneToManyIds(input);
    expect(input).toEqual([[2n, 1n, 2n], [3n]]);
    expect(first).toEqual([2n, 1n, 2n]);
  });
});
