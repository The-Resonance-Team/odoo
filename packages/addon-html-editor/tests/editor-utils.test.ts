import { describe, expect, test } from 'bun:test';

import {
  READ,
  resourceSequenceSymbol,
  trackOccurrences,
  trackOccurrencesPair,
  weakMemoize,
  withSequence,
} from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/functions.js,
// tracking.js and resource.js (commit 67611077d3ee).

describe('trackOccurrences', () => {
  test('first occurrence only', () => {
    const isFirst = trackOccurrences();
    expect(isFirst('a')).toBe(true);
    expect(isFirst('a')).toBe(false);
    expect(isFirst('b')).toBe(true);
  });
});

describe('trackOccurrencesPair', () => {
  test('order matters', () => {
    const isFirst = trackOccurrencesPair();
    expect(isFirst('a', 'b')).toBe(true);
    expect(isFirst('a', 'b')).toBe(false);
    expect(isFirst('b', 'a')).toBe(true);
  });
});

describe('weakMemoize', () => {
  test('memoizes per object argument', () => {
    let calls = 0;
    const memoized = weakMemoize((value: { n: number }) => {
      calls += 1;
      return value.n * 2;
    });
    const first = { n: 2 };
    const second = { n: 3 };
    expect(memoized(first)).toBe(4);
    expect(memoized(first)).toBe(4);
    expect(calls).toBe(1);
    expect(memoized(second)).toBe(6);
    expect(calls).toBe(2);
  });
});

describe('resource sequences', () => {
  test('withSequence wraps an object with its sequence', () => {
    const object = { a: 1 };
    const wrapped = withSequence(5, object);
    expect(wrapped[resourceSequenceSymbol]).toBe(5);
    expect(wrapped.object).toBe(object);
    expect(READ).toBe(0);
  });

  test('a non numeric sequence throws', () => {
    expect(() => withSequence('x' as unknown as number, {})).toThrow();
  });
});
