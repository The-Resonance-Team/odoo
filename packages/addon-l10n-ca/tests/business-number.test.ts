import { describe, expect, test } from 'bun:test';

import {
  formatCaBusinessNumber,
  isCaBusinessNumberValid,
  validateCaBusinessNumber,
} from '@odoo/addon-l10n-ca';

describe('Canadian Business Number (base res_partner.format_vat_ca + stdnum ca.bn)', () => {
  test('format uppercases and removes dashes and spaces', () => {
    expect(formatCaBusinessNumber('123 456 782 RT 0001')).toBe('123456782RT0001');
    expect(formatCaBusinessNumber('123456782rt0001')).toBe('123456782RT0001');
    expect(formatCaBusinessNumber(' 123456782 ')).toBe('123456782');
    // stdnum compact only removes '-' and ' ', not dots.
    expect(formatCaBusinessNumber('123.456.782')).toBe('123.456.782');
  });

  test('the vectors Odoo accepts (test_vat_numbers.py:187-196)', () => {
    for (const bn of [
      '123456782',
      '123456782RT0001',
      '123456782RP0001',
      '123456782RC0001',
      '123456782RM0001',
      '123 456 782 RT 0001',
      '123456782rt0001',
    ]) {
      expect(isCaBusinessNumberValid(bn)).toBe(true);
    }
    expect(validateCaBusinessNumber('123 456 782 RT 0001')).toEqual({
      ok: true,
      value: '123456782RT0001',
    });
  });

  test('the vectors Odoo rejects (test_vat_numbers.py:199-207)', () => {
    expect(validateCaBusinessNumber('123456789')).toEqual({
      ok: false,
      error: 'invalid_checksum',
    });
    expect(validateCaBusinessNumber('123456789RT0001')).toEqual({
      ok: false,
      error: 'invalid_checksum',
    });
    expect(validateCaBusinessNumber('12345678')).toEqual({ ok: false, error: 'invalid_length' });
    expect(validateCaBusinessNumber('123456782XX0001')).toEqual({
      ok: false,
      error: 'invalid_component',
    });
    expect(validateCaBusinessNumber('123456782RT001')).toEqual({
      ok: false,
      error: 'invalid_length',
    });
    expect(validateCaBusinessNumber('12345678Z')).toEqual({ ok: false, error: 'invalid_format' });
  });

  test('a BN15 needs a numeric four-digit reference', () => {
    expect(validateCaBusinessNumber('123456782RT00A1')).toEqual({
      ok: false,
      error: 'invalid_format',
    });
  });
});
