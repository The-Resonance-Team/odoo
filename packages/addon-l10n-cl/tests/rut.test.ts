import { describe, expect, test } from 'bun:test';

import {
  compactRut,
  formatDottedVatCl,
  isValidRut,
  rutCheckDigit,
  validateRut,
} from '@odoo/addon-l10n-cl';

// Vectors: the three reference partners of l10n_cl data/res_partner.xml
// (par_cfa 66666666-6, par_tgr 60805000-0, par_sii 60803000-K), the test
// partner of tests/test_latam_document_type.py (76201224-3), and the CL_RUN
// placeholder 12345678-5 (partner_identifiers.py:12).
describe('validateRut (stdnum.cl.rut used by l10n_cl)', () => {
  test('accepts the reference RUTs with and without separators', () => {
    for (const rut of ['66666666-6', '60805000-0', '60803000-K', '76201224-3', '12345678-5']) {
      expect(validateRut(rut)).toEqual({ valid: true, rut: compactRut(rut) });
      expect(isValidRut(rut)).toBe(true);
    }
    expect(validateRut('76.201.224-3')).toEqual({ valid: true, rut: '762012243' });
    expect(validateRut('762012243')).toEqual({ valid: true, rut: '762012243' });
  });

  test('uppercases a lowercase check character', () => {
    expect(validateRut('60803000-k')).toEqual({ valid: true, rut: '60803000K' });
  });

  test('reports a wrong check digit', () => {
    expect(validateRut('76201224-4')).toEqual({ valid: false, error: 'invalid_checksum' });
    expect(validateRut('60805000-1')).toEqual({ valid: false, error: 'invalid_checksum' });
  });

  test('reports a non-numeric body', () => {
    expect(validateRut('76A01224-3')).toEqual({ valid: false, error: 'invalid_format' });
    expect(validateRut('K1234567-8')).toEqual({ valid: false, error: 'invalid_format' });
  });

  test('reports a short number before checking the body', () => {
    expect(validateRut('123-4')).toEqual({ valid: false, error: 'invalid_length' });
    expect(validateRut('')).toEqual({ valid: false, error: 'invalid_length' });
  });
});

describe('rutCheckDigit', () => {
  test('matches the check characters of the reference RUTs', () => {
    expect(rutCheckDigit('66666666')).toBe('6');
    expect(rutCheckDigit('60805000')).toBe('0');
    expect(rutCheckDigit('60803000')).toBe('K');
    expect(rutCheckDigit('76201224')).toBe('3');
    expect(rutCheckDigit('12345678')).toBe('5');
  });

  test('cycles the 2..7 weights from the right', () => {
    // 7*2 + 6*3 + 5*4 + 4*5 + 3*6 + 2*7 + 1*2 = 106; 106 % 11 = 7; 11 - 7 = 4.
    expect(rutCheckDigit('1234567')).toBe('4');
  });
});

describe('formatDottedVatCl (res_partner.py:34-37)', () => {
  test('groups the body in thousands with dots and keeps the check character', () => {
    expect(formatDottedVatCl('76201224-3')).toBe('76.201.224-3');
    expect(formatDottedVatCl('60805000-0')).toBe('60.805.000-0');
    expect(formatDottedVatCl('60803000-K')).toBe('60.803.000-K');
    expect(formatDottedVatCl('12345678-5')).toBe('12.345.678-5');
  });

  test('throws where Odoo would raise IndexError or ValueError', () => {
    expect(() => formatDottedVatCl('762012243')).toThrow(RangeError);
    expect(() => formatDottedVatCl('76A01224-3')).toThrow(TypeError);
  });
});
