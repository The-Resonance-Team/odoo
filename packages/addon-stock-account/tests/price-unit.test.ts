import { describe, expect, test } from 'bun:test';

import * as entry from '../price-unit';
import * as root from '../index';

// The price-unit entry point re-exports the canonical ports of the root entry
// point; it has no implementation of its own.

describe('price-unit entry point', () => {
  test('every function is the canonical root export', () => {
    const names = Object.keys(entry).filter(
      (name) => typeof (entry as Record<string, unknown>)[name] === 'function',
    );
    expect(names.length > 0).toBe(true);
    for (const name of names) {
      expect((entry as Record<string, unknown>)[name]).toBe(
        (root as Record<string, unknown>)[name],
      );
    }
  });
});
