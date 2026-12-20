import { describe, expect, test } from 'bun:test';

import {
  BR_ADDITIONAL_IDENTIFIERS_METADATA,
  BR_TIN_METADATA,
  checkBrVat,
  compactCpf,
  isValidCnpj,
  isValidCpf,
  normalizeIdentifier,
  validateIdentifier,
} from '@odoo/addon-l10n-br';

// Values from odoo-old: l10n_br/tests/test_l10n_br_pix.py ("00740886967"),
// l10n_br/demo/demo_company.xml (49233848000150) and
// odoo/addons/base/tests/test_vat_numbers.py::test_cnpj_br
// ("12.ABC.345/01DE-35", "51.494.569/0131-70", invalid "49.233.848/0001-59").
describe('Brazilian partner identifiers', () => {
  test('metadata matches the l10n_br and base declarations', () => {
    expect(BR_ADDITIONAL_IDENTIFIERS_METADATA.BR_CN.label).toBe('CPF');
    expect(BR_ADDITIONAL_IDENTIFIERS_METADATA.BR_CN.category).toBe('CN');
    expect(BR_ADDITIONAL_IDENTIFIERS_METADATA.BR_CN.countries).toEqual(['BR']);
    expect(BR_TIN_METADATA.label).toBe('CNPJ');
    expect(BR_TIN_METADATA.category).toBe('TIN');
  });

  test('normalizes void placeholders like Odoo', () => {
    expect(normalizeIdentifier(undefined)).toBeNull();
    expect(normalizeIdentifier('')).toBeNull();
    expect(normalizeIdentifier('/')).toBeNull();
    expect(normalizeIdentifier('N/A')).toBeNull();
    expect(normalizeIdentifier('not applicable')).toBeNull();
    expect(normalizeIdentifier(' 00740886967 ')).toBe('00740886967');
  });

  test('validates CPF check digits', () => {
    expect(compactCpf('390.533.447-05')).toBe('39053344705');
    expect(isValidCpf('390.533.447-05')).toBe(true);
    expect(isValidCpf('00740886967')).toBe(true);
    expect(isValidCpf('444444321')).toBe(false);
    expect(isValidCpf('11111111111')).toBe(false);
    expect(isValidCpf('39053344706')).toBe(false);
  });

  test('validates numeric and alphanumeric CNPJ', () => {
    expect(isValidCnpj('49233848000150')).toBe(true);
    expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true);
    expect(isValidCnpj('51.494.569/0131-70')).toBe(true);
    expect(isValidCnpj('49.233.848/0001-59')).toBe(false);
    expect(isValidCnpj('00000000000000')).toBe(false);
    expect(isValidCnpj('4923384800015')).toBe(false);
  });

  test('checkBrVat accepts either identifier', () => {
    expect(checkBrVat('00740886967')).toBe(true);
    expect(checkBrVat('49233848000150')).toBe(true);
    expect(checkBrVat('not-a-number')).toBe(false);
  });

  test('validateIdentifier follows the false/error/setnull contract', () => {
    expect(validateIdentifier('BR_CN', '390.533.447-05')).toEqual({
      valid: true,
      value: '39053344705',
      example: '390.533.447-05',
    });
    expect(validateIdentifier('BR_TIN', '49.233.848/0001-59')).toEqual({
      valid: false,
      value: '49.233.848/0001-59',
      example: '16.727.230/0001-97',
    });
    expect(validateIdentifier('BR_TIN', '49.233.848/0001-59', 'setnull').value).toBeNull();
    expect(() => validateIdentifier('BR_TIN', '49.233.848/0001-59', 'error')).toThrow(
      'Invalid identifier: 49.233.848/0001-59 (CNPJ).\nExample: 16.727.230/0001-97',
    );
    expect(validateIdentifier('BR_CN', '/')).toEqual({ valid: true, value: null, example: null });
  });
});
