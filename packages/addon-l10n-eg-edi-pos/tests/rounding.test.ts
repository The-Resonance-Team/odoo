import { describe, expect, test } from 'bun:test';

import { EDI_DEFAULT_PRECISION_DIGITS, ediRound } from '@odoo/addon-l10n-eg-edi-pos';

// `account.move._l10n_eg_edi_round` is `json_float_round`, i.e. Odoo's
// `float_round` HALF-UP (odoo/tools/float_utils.py:72-153).
describe('ediRound (account_move.py:463-468, float_utils.py:72-153)', () => {
  test('the default precision is five digits', () => {
    expect(EDI_DEFAULT_PRECISION_DIGITS).toBe(5);
    expect(ediRound(1.23456789)).toBe(1.23457);
    expect(ediRound(1.23456789, 2)).toBe(1.23);
  });

  test('HALF-UP corrects the binary tie representation like Odoo', () => {
    // 2.675 is 2.6749999999999998 in binary; the epsilon makes the tie round up.
    expect(ediRound(2.675, 2)).toBe(2.68);
    expect(ediRound(1.005, 2)).toBe(1.01);
  });

  test('ties go away from zero at zero digits', () => {
    expect(ediRound(2.5, 0)).toBe(3);
    expect(ediRound(-2.5, 0)).toBe(-3);
    expect(ediRound(1.5, 0)).toBe(2);
  });

  test('zero keeps Odoo early return', () => {
    expect(ediRound(0)).toBe(0);
    expect(ediRound(-0)).toBe(0);
    expect(Object.is(ediRound(-0), -0)).toBe(false);
  });
});
