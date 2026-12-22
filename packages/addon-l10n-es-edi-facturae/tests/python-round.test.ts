import { describe, expect, test } from 'bun:test';

import { pythonFixed, pythonRound } from '@odoo/addon-l10n-es-edi-facturae';

// The Odoo Facturae code formats rates with Python f-strings
// (account_move.py:321, 379, 445 in l10n_es_edi_facturae), which round the
// exact binary value half to even. JavaScript's toFixed rounds half away from
// zero, so these cases pin the difference.

describe('pythonRound', () => {
  test('halves go to the even neighbour', () => {
    expect(pythonRound(2.5)).toBe(2);
    expect(pythonRound(3.5)).toBe(4);
    expect(pythonRound(-2.5)).toBe(-2);
    expect(pythonRound(0.125, 2)).toBe(0.12);
  });

  test('the binary value decides, not the decimal text', () => {
    // 2.675 is really 2.674999999999999822...
    expect(pythonRound(2.675, 2)).toBe(2.67);
    expect(pythonRound(1.005, 2)).toBe(1);
  });

  test('negative digits round to tens and hundreds', () => {
    expect(pythonRound(1234, -2)).toBe(1200);
    expect(pythonRound(1250, -2)).toBe(1200);
    expect(pythonRound(1350, -2)).toBe(1400);
  });
});

describe('pythonFixed', () => {
  test('formats half to even at the requested decimals', () => {
    // (0.03125).toFixed(4) is '0.0313' in JavaScript.
    expect(pythonFixed(0.03125, 4)).toBe('0.0312');
    expect(pythonFixed(0.125, 2)).toBe('0.12');
    expect(pythonFixed(0.135, 2)).toBe('0.14');
    expect(pythonFixed(21, 3)).toBe('21.000');
    expect(pythonFixed(15, 3)).toBe('15.000');
  });

  test('keeps the sign of a negative value that rounds to zero', () => {
    expect(pythonFixed(-0.004, 2)).toBe('-0.00');
    expect(pythonFixed(-0, 2)).toBe('-0.00');
  });

  test('non-finite values fail like Python', () => {
    expect(() => pythonFixed(Number.NaN, 2)).toThrow('cannot convert float NaN to integer');
    expect(() => pythonFixed(Number.POSITIVE_INFINITY, 2)).toThrow(
      'cannot convert float infinity to integer',
    );
  });
});
