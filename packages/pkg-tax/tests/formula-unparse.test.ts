// `ast.unparse` rules of CPython 3.12 as `normalizeFormula` applies them: parentheses by precedence,
// `repr` of numbers and strings, lambda, comprehensions, slices, f-strings. The expected texts come from
// the Python of the capture image; the formula-check vectors repeat this against real Odoo.
import { describe, expect, test } from 'bun:test';

import { checkFormula, normalizeFormula } from '../formula';
import { UNPARSED } from './formula-unparse.data';
import { UNPARSED_MORE } from './formula-unparse-more.data';

describe('ast.unparse parity', () => {
  for (const [formula, expected] of [...UNPARSED, ...UNPARSED_MORE]) {
    test(JSON.stringify(formula), () => {
      const result = normalizeFormula(formula);
      expect(result.ok && result.normalized).toBe(expected);
    });
  }

  test('a normalized text is its own normalization', () => {
    for (const [, expected] of [...UNPARSED, ...UNPARSED_MORE]) {
      const again = normalizeFormula(expected);
      expect(again.ok && again.normalized).toBe(expected);
    }
  });

  test('literal forms are written as Python writes them', () => {
    const result = checkFormula('1_000 + 0x10 + 1e3 + .5 + 5. + 1e-5 + 1e16 + -.01');
    expect(result.ok && result.normalized).toBe(
      '1000 + 16 + 1000.0 + 0.5 + 5.0 + 1e-05 + 1e+16 + -0.01',
    );
  });
});
