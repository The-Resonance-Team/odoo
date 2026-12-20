import { describe, expect, test } from 'bun:test';

import {
  DO_ADDITIONAL_IDENTIFIERS_METADATA,
  additionalIdentifiersMetadata,
  doRncCheckDigit,
  hasRnc,
  portalAdditionalIdentifiersWhitelist,
  validateDoCedula,
  validateDoRnc,
} from '@odoo/addon-l10n-do';

describe('DO cedula validation (stdnum.do.cedula)', () => {
  test('accepts the stdnum doctest number and compacts separators', () => {
    expect(validateDoCedula('00113918205')).toEqual({
      valid: true,
      value: '00113918205',
      issue: null,
    });
    expect(validateDoCedula('001-1391820-5')).toEqual({
      valid: true,
      value: '00113918205',
      issue: null,
    });
  });

  test('rejects a bad checksum, format and length with distinct issues', () => {
    expect(validateDoCedula('00113918204').issue).toBe('invalid_checksum');
    expect(validateDoCedula('0011391820A').issue).toBe('invalid_format');
    expect(validateDoCedula('0011391820').issue).toBe('invalid_length');
    expect(validateDoCedula('').issue).toBe('invalid_format');
  });

  test('a whitelisted number is valid although it fails the checksum', () => {
    expect(validateDoCedula('00000021249')).toEqual({
      valid: true,
      value: '00000021249',
      issue: null,
    });
  });
});

describe('DO RNC validation (stdnum.do.rnc)', () => {
  test('computes the check digit with weights 7,9,8,6,5,4,3,2', () => {
    expect(doRncCheckDigit('10185004')).toBe('3');
  });

  test('accepts the stdnum doctest number in any separator form', () => {
    expect(validateDoRnc('1-01-85004-3')).toEqual({ valid: true, value: '101850043', issue: null });
    expect(validateDoRnc('101850043').valid).toBe(true);
  });

  test('rejects a bad checksum, format and length', () => {
    expect(validateDoRnc('101850042').issue).toBe('invalid_checksum');
    expect(validateDoRnc('1018A0043').issue).toBe('invalid_format');
    expect(validateDoRnc('10185004').issue).toBe('invalid_length');
  });

  test('a whitelisted RNC is valid although it fails the checksum', () => {
    expect(validateDoRnc('101581601').valid).toBe(true);
  });
});

describe('partner identifier metadata', () => {
  test('DO_CEDULA carries the l10n_do metadata and validator', () => {
    const meta = DO_ADDITIONAL_IDENTIFIERS_METADATA.DO_CEDULA!;
    expect(meta.sequence).toBe(2);
    expect(meta.label).toBe('Cédula');
    expect(meta.category).toBe('CN');
    expect(meta.placeholder).toBe('00113918205');
    expect(meta.countries).toEqual(['DO']);
    expect(meta.validate('00113918205').valid).toBe(true);
  });

  test('the DO metadata is merged over the base metadata', () => {
    const base = {
      DO_CEDULA: { ...DO_ADDITIONAL_IDENTIFIERS_METADATA.DO_CEDULA!, sequence: 99 },
      BASE_VAT: { ...DO_ADDITIONAL_IDENTIFIERS_METADATA.DO_CEDULA!, sequence: 1 },
    };
    const merged = additionalIdentifiersMetadata(base);
    expect(merged.DO_CEDULA!.sequence).toBe(2);
    expect(merged.BASE_VAT!.sequence).toBe(1);
  });

  test('hasRnc is true only for a non-empty DO_RNC', () => {
    expect(hasRnc({ DO_RNC: '101850043' })).toBe(true);
    expect(hasRnc({ DO_RNC: '' })).toBe(false);
    expect(hasRnc({ DO_CEDULA: '00113918205' })).toBe(false);
    expect(hasRnc({})).toBe(false);
  });

  test('the portal whitelist adds DO_CEDULA only when both countries are DO', () => {
    const base = new Set(['BASE']);
    const both = portalAdditionalIdentifiersWhitelist({
      base,
      companyFiscalCountryCode: 'DO',
      partnerCountryCode: 'DO',
    });
    expect([...both].sort()).toEqual(['BASE', 'DO_CEDULA']);
    expect(base.has('DO_CEDULA')).toBe(false);
    for (const [company, partner] of [
      ['DO', 'US'],
      ['US', 'DO'],
      ['DO', null],
      [null, 'DO'],
    ] as const) {
      const whitelist = portalAdditionalIdentifiersWhitelist({
        base,
        companyFiscalCountryCode: company,
        partnerCountryCode: partner,
      });
      expect(whitelist.has('DO_CEDULA')).toBe(false);
    }
  });
});
