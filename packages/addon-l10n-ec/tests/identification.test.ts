import { describe, expect, test } from 'bun:test';

import {
  EC_IDENTIFICATION_TYPES,
  EC_PARTNER_ID_CODES,
  ecAtsCode,
  ecIdentificationType,
  isFinalConsumer,
} from '@odoo/addon-l10n-ec';

describe('final consumer', () => {
  test('is the 13-digit 9999999999999', () => {
    expect(isFinalConsumer('9999999999999')).toBe(true);
    expect(isFinalConsumer('999999999999')).toBe(false);
    expect(isFinalConsumer(null)).toBe(false);
    expect(isFinalConsumer(undefined)).toBe(false);
  });
});

describe('identification type mapping (res_partner.py:21-26)', () => {
  test('maps the three known preferred-identifier keys', () => {
    expect(EC_IDENTIFICATION_TYPES).toEqual({
      EC_RUC: 'ruc',
      EC_DNI: 'cedula',
      PASSPORT: 'passport',
    });
    expect(ecIdentificationType('EC_RUC')).toBe('ruc');
    expect(ecIdentificationType('EC_DNI')).toBe('cedula');
    expect(ecIdentificationType('PASSPORT')).toBe('passport');
  });

  test('anything else is foreign', () => {
    expect(ecIdentificationType('OTHER')).toBe('foreign');
    expect(ecIdentificationType(null)).toBe('foreign');
    expect(ecIdentificationType(undefined)).toBe('foreign');
  });
});

describe('ATS code (res_partner.py:68-76)', () => {
  test('uses the move direction and identification type', () => {
    expect(
      ecAtsCode({
        moveType: 'out_invoice',
        identifierKey: 'EC_RUC',
        identifierValue: '1792060346001',
      }),
    ).toBe('04');
    expect(
      ecAtsCode({
        moveType: 'in_invoice',
        identifierKey: 'EC_RUC',
        identifierValue: '1792060346001',
      }),
    ).toBe('01');
    expect(
      ecAtsCode({ moveType: 'out_refund', identifierKey: 'EC_DNI', identifierValue: '1714307103' }),
    ).toBe('05');
    expect(
      ecAtsCode({ moveType: 'in_refund', identifierKey: 'EC_DNI', identifierValue: '1714307103' }),
    ).toBe('02');
    expect(
      ecAtsCode({ moveType: 'out_invoice', identifierKey: 'PASSPORT', identifierValue: 'X1' }),
    ).toBe('06');
    expect(
      ecAtsCode({ moveType: 'in_invoice', identifierKey: 'PASSPORT', identifierValue: 'X1' }),
    ).toBe('03');
  });

  test('an unknown identifier is foreign in both directions', () => {
    expect(
      ecAtsCode({ moveType: 'out_invoice', identifierKey: 'OTHER', identifierValue: 'X' }),
    ).toBe('06');
    expect(ecAtsCode({ moveType: 'in_invoice', identifierKey: null, identifierValue: null })).toBe(
      '03',
    );
  });

  test('the final consumer code wins over direction', () => {
    expect(
      ecAtsCode({
        moveType: 'out_invoice',
        identifierKey: 'EC_RUC',
        identifierValue: '9999999999999',
      }),
    ).toBe('07');
  });

  test('an unknown direction has no code', () => {
    expect(
      ecAtsCode({ moveType: 'entry', identifierKey: 'EC_RUC', identifierValue: '1792060346001' }),
    ).toBeNull();
  });

  test('the code table is the subset of ATS Table 2 documented in Odoo', () => {
    expect(EC_PARTNER_ID_CODES).toEqual({
      in_ruc: '01',
      in_cedula: '02',
      in_passport: '03',
      in_foreign: '03',
      out_ruc: '04',
      out_cedula: '05',
      out_passport: '06',
      out_foreign: '06',
      final_consumer: '07',
      foreign: '08',
    });
  });
});
