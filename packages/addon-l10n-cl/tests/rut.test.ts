import { describe, expect, test } from 'bun:test';

import {
  ClDataError,
  compactRut,
  formatDottedVatCl,
  isValidRut,
  rutCheckDigit,
  validateRut,
} from '@odoo/addon-l10n-cl';

describe('RUT validation (stdnum.cl.rut as used by l10n_cl/tools/partner_identifiers.py)', () => {
  test('known valid RUTs from the Odoo data and docs', () => {
    // res_partner.xml: par_sii, par_tgr, par_cfa; account tests: 76201224-3;
    // partner_identifiers.py placeholder: 12345678-5.
    for (const rut of ['60803000-K', '60805000-0', '66666666-6', '76201224-3', '12345678-5']) {
      expect(validateRut(rut)).toEqual({ valid: true, compact: compactRut(rut) });
      expect(isValidRut(rut)).toBe(true);
    }
  });

  test('compact form drops dots, spaces, hyphens and an optional CL prefix', () => {
    expect(compactRut('76.201.224-3')).toBe('762012243');
    expect(compactRut('CL 12583247-5')).toBe('125832475');
    expect(compactRut(' cl 60805000-0 ')).toBe('608050000');
  });

  test('check digit uses mod-11 weights 2..7 from the right', () => {
    expect(rutCheckDigit('60805000')).toBe('0');
    expect(rutCheckDigit('60803000')).toBe('K');
    expect(rutCheckDigit('76201224')).toBe('3');
    expect(rutCheckDigit('66666666')).toBe('6');
  });

  test('rejects a wrong check digit, a bad length and a non-numeric body', () => {
    expect(validateRut('76201224-4')).toEqual({ valid: false, reason: 'invalid_checksum' });
    expect(validateRut('123-4')).toEqual({ valid: false, reason: 'invalid_length' });
    expect(validateRut('ABCDEFGH-1')).toEqual({ valid: false, reason: 'invalid_format' });
    expect(isValidRut('60805000-1')).toBe(false);
  });

  test('_format_dotted_vat_cl groups the body in thousands', () => {
    expect(formatDottedVatCl('76201224-3')).toBe('76.201.224-3');
    expect(formatDottedVatCl('60805000-0')).toBe('60.805.000-0');
    expect(formatDottedVatCl('1000000-K')).toBe('1.000.000-K');
  });

  test('a malformed VAT raises a typed error instead of IndexError/ValueError', () => {
    const noDash = (() => {
      try {
        formatDottedVatCl('762012243');
      } catch (error) {
        return error;
      }
      throw new Error('expected a throw');
    })();
    expect(noDash).toBeInstanceOf(ClDataError);
    expect((noDash as ClDataError).code).toBe('invalid_vat_format');
    expect(() => formatDottedVatCl('ABC-1')).toThrow(ClDataError);
  });
});
