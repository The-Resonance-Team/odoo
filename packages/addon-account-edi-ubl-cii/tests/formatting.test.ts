import { describe, expect, test } from 'bun:test';

import {
  FloatFmt,
  formatFloat,
  floatRepr,
  isIdentifierVoid,
  normalizeIdentifier,
  vatIsEqual,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py
// and odoo-old/odoo/tools/float_utils.py.

describe('FloatFmt (account_edi_common.py:150-186)', () => {
  test('defaults to two decimals', () => {
    expect(String(new FloatFmt(1.5))).toBe('1.50');
  });

  test('rounds to min_dp without max_dp', () => {
    expect(String(new FloatFmt(1.005, 2))).toBe('1.01');
    expect(String(new FloatFmt(0.0001, 2))).toBe('0.00');
  });

  test('with max_dp rounds there and drops trailing zeros down to min_dp', () => {
    // The source example: 0.499 with max 2 is best represented as 0.50.
    expect(String(new FloatFmt(0.499, 2, 2))).toBe('0.50');
    expect(String(new FloatFmt(1.5, 2, 4))).toBe('1.50');
    expect(String(new FloatFmt(1.23456, 2, 4))).toBe('1.2346');
  });

  test('an invalid precision renders the placeholder', () => {
    expect(String(new FloatFmt(1, 2.5))).toBe('<FloatFmt()>');
  });

  test('JSON serialization keeps the formatted string', () => {
    expect(JSON.stringify({ amount: new FloatFmt(2, 3) })).toBe('{"amount":"2.000"}');
  });
});

describe('floatRepr and formatFloat (float_utils.py:313-329, account_edi_common.py:219-222)', () => {
  test('float_repr normalizes a zero at the precision', () => {
    expect(floatRepr(0.0001, 2)).toBe('0.00');
    expect(floatRepr(1.5, 2)).toBe('1.50');
  });

  test('format_float keeps null and rounds otherwise', () => {
    expect(formatFloat(null, 2)).toBeNull();
    expect(formatFloat(undefined, 2)).toBeNull();
    expect(formatFloat(1.005, 2)).toBe('1.01');
    expect(formatFloat(1, 3)).toBe('1.000');
  });
});

describe('vatIsEqual (account_edi_common.py:273-291)', () => {
  const belgium = { code: 'BE' };

  test('ignores spaces, dots, case and the country prefix', () => {
    expect(vatIsEqual('BE0477472701', 'be 0477.472.701', belgium)).toBe(true);
  });

  test('strips the country-specific VAT prefix variants', () => {
    expect(vatIsEqual('EL123456789', '123456789', { code: 'GR' })).toBe(true);
    expect(vatIsEqual('XI123456789', '123456789', { code: 'GB' })).toBe(true);
    expect(vatIsEqual('T123456789', '123456789', { code: 'JP' })).toBe(true);
  });

  test('normalizes the Swiss suffix and separators', () => {
    expect(vatIsEqual('CHE-123.456.789 TVA', 'CHE123456789', { code: 'CH' })).toBe(true);
  });

  test('without a country no prefix is stripped', () => {
    expect(vatIsEqual('BE123', '123')).toBe(false);
  });

  test('different numbers are not equal', () => {
    expect(vatIsEqual('BE0477472701', 'BE0477472702', belgium)).toBe(false);
  });
});

describe('identifier placeholders (partner_identifiers.py:1067-1076)', () => {
  test('void placeholders', () => {
    for (const value of [null, '', '/', 'na', 'NA', 'N/A', 'not applicable']) {
      expect(isIdentifierVoid(value)).toBe(true);
    }
    expect(isIdentifierVoid('BE0477472701')).toBe(false);
  });

  test('normalization trims real values and nulls placeholders', () => {
    expect(normalizeIdentifier('  BE0477472701 ')).toBe('BE0477472701');
    expect(normalizeIdentifier('/')).toBeNull();
    expect(normalizeIdentifier(null)).toBeNull();
  });
});
