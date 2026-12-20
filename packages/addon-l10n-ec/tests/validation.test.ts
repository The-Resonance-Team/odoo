import { describe, expect, test } from 'bun:test';

import {
  EC_ADDITIONAL_IDENTIFIERS_METADATA,
  compactEcCedula,
  compactEcVat,
  ecVatValidationMessage,
  isValidEcCedula,
  isValidEcRuc,
  isValidEcVat,
  validateEcCedula,
  validateEcRuc,
} from '@odoo/addon-l10n-ec';

describe('cédula (stdnum.ec.ci)', () => {
  test('compacts spaces and hyphens, uppercases', () => {
    expect(compactEcCedula(' 171430710-3 ')).toBe('1714307103');
    expect(compactEcCedula('171430710.3')).toBe('171430710.3');
  });

  test('accepts the stdnum docstring vector', () => {
    expect(validateEcCedula('171430710-3')).toEqual({
      valid: true,
      value: '1714307103',
      reason: null,
    });
    expect(isValidEcCedula('1714307103')).toBe(true);
  });

  test('rejects a wrong check digit', () => {
    expect(validateEcCedula('1714307104')).toEqual({
      valid: false,
      value: '1714307104',
      reason: 'checksum',
    });
  });

  test('rejects a missing digit', () => {
    expect(validateEcCedula('171430710').reason).toBe('length');
  });

  test('rejects non-digits', () => {
    expect(validateEcCedula('17143071A3').reason).toBe('format');
  });

  test('rejects an unknown province code', () => {
    expect(validateEcCedula('2514307103').reason).toBe('component');
  });

  test('rejects a third digit above 6', () => {
    expect(validateEcCedula('1794307103').reason).toBe('component');
  });

  test('the EC_DNI metadata uses the same validator', () => {
    const ecDni = EC_ADDITIONAL_IDENTIFIERS_METADATA.EC_DNI;
    expect(ecDni?.category).toBe('CN');
    expect(ecDni?.countries).toEqual(['EC']);
    expect(ecDni?.placeholder).toBe('1714616123');
    expect(ecDni?.validate?.('1714307103').valid).toBe(true);
    expect(ecDni?.validate?.('1714307104').valid).toBe(false);
  });
});

describe('RUC (stdnum.ec.ruc)', () => {
  test('accepts the stdnum docstring vector', () => {
    expect(validateEcRuc('1792060346-001')).toEqual({
      valid: true,
      value: '1792060346001',
      reason: null,
    });
    expect(isValidEcRuc('1792060346001')).toBe(true);
  });

  test('accepts a natural RUC built on a valid cédula', () => {
    expect(isValidEcRuc('1714307103001')).toBe(true);
  });

  test('rejects a natural RUC with a zero establishment number', () => {
    expect(validateEcRuc('1714307103000').reason).toBe('component');
  });

  test('rejects the stdnum invalid-check-digit vector', () => {
    expect(validateEcRuc('1763154690001').reason).toBe('checksum');
  });

  test('rejects the stdnum too-short vector', () => {
    expect(validateEcRuc('179206034601').reason).toBe('length');
  });

  test('rejects non-digits, bad provinces and an unknown third digit', () => {
    expect(validateEcRuc('179206034600A').reason).toBe('format');
    expect(validateEcRuc('2514307103001').reason).toBe('component');
    expect(validateEcRuc('1774307103001').reason).toBe('component');
  });
});

describe('EC VAT check (res_partner.py:2009-2011, :2449-2450)', () => {
  test('is only length 10/13 plus decimal digits', () => {
    expect(compactEcVat(' 179-206-0346-001 ')).toBe('1792060346001');
    expect(isValidEcVat('1792060346001')).toBe(true);
    expect(isValidEcVat('1792060346')).toBe(true);
    expect(isValidEcVat('179-206-0346-001')).toBe(true);
    expect(isValidEcVat('17920603460')).toBe(false);
    expect(isValidEcVat('')).toBe(false);
    expect(isValidEcVat('179206034600A')).toBe(false);
  });
});

describe('VAT validation message (res_partner.py:56-66)', () => {
  test('names an invalid cédula', () => {
    const message = ecVatValidationMessage({
      countryCode: 'EC',
      identifierKey: 'EC_DNI',
      identifierValue: '1714307104',
    });
    expect(message).toContain('The VAT 1714307104 seems to be invalid');
    expect(message).toContain('the tenth digit');
  });

  test('is silent for a valid cédula', () => {
    expect(
      ecVatValidationMessage({
        countryCode: 'EC',
        identifierKey: 'EC_DNI',
        identifierValue: '1714307103',
      }),
    ).toBeNull();
  });

  test('never reports a RUC: Odoo validates it with validation=False', () => {
    expect(
      ecVatValidationMessage({
        countryCode: 'EC',
        identifierKey: 'EC_RUC',
        identifierValue: '123',
      }),
    ).toBeNull();
  });

  test('is silent outside Ecuador, without a value and for the final consumer', () => {
    const invalidCedula = '1714307104';
    expect(
      ecVatValidationMessage({
        countryCode: 'PE',
        identifierKey: 'EC_DNI',
        identifierValue: invalidCedula,
      }),
    ).toBeNull();
    expect(
      ecVatValidationMessage({
        countryCode: 'EC',
        identifierKey: 'EC_DNI',
        identifierValue: null,
      }),
    ).toBeNull();
    expect(
      ecVatValidationMessage({
        countryCode: 'EC',
        identifierKey: 'EC_DNI',
        identifierValue: '9999999999999',
      }),
    ).toBeNull();
  });
});
