import { describe, expect, test } from 'bun:test';

import {
  extractDigits,
  hsnCodeError,
  invalidInvoiceHsnLineIds,
  isHsnShapeValid,
  isServiceHsn,
  productHsnWarning,
} from '@odoo/addon-l10n-in';

describe('HSN helpers', () => {
  test('digit extraction keeps every digit run in order', () => {
    expect(extractDigits(null)).toBe('');
    expect(extractDigits('')).toBe('');
    expect(extractDigits('HSN 1234-56')).toBe('123456');
    expect(extractDigits('99AB/C')).toBe('99');
  });

  test('service HSNs start with 99 after cleaning', () => {
    expect(isServiceHsn('9983')).toBe(true);
    expect(isServiceHsn('99AB')).toBe(true);
    expect(isServiceHsn('1234')).toBe(false);
    expect(isServiceHsn(null)).toBe(false);
  });

  test('shape is 4, 6 or 8 digits', () => {
    expect(isHsnShapeValid('1234')).toBe(true);
    expect(isHsnShapeValid('123456')).toBe(true);
    expect(isHsnShapeValid('12345678')).toBe(true);
    expect(isHsnShapeValid('123')).toBe(false);
    expect(isHsnShapeValid('12345')).toBe(false);
    expect(isHsnShapeValid('1234A')).toBe(false);
    expect(isHsnShapeValid(null)).toBe(false);
  });

  test('line HSN error messages', () => {
    expect(hsnCodeError({ hsnCode: '1234', lineName: 'L1', productName: 'P' })).toBe(null);
    expect(hsnCodeError({ hsnCode: '12AB34', lineName: 'L1', productName: 'P' })).toBe(null);
    expect(hsnCodeError({ hsnCode: null, lineName: 'L1', productName: 'P' })).toEqual({
      code: 'missing',
      message: 'HSN code is not set in product line L1',
    });
    expect(hsnCodeError({ hsnCode: '12345', lineName: 'L1', productName: 'P' })).toEqual({
      code: 'invalid',
      message: 'Invalid HSN Code (12345) in product line P',
    });
    expect(hsnCodeError({ hsnCode: '12', lineName: 'L1', productName: null })).toEqual({
      code: 'invalid',
      message: 'Invalid HSN Code (12) in product line L1',
    });
  });

  test('product HSN warning follows the largest company digit setting', () => {
    expect(productHsnWarning({ saleOk: true, hsnCode: '1234', activeHsnCodeDigitLen: 4 })).toBe(
      null,
    );
    expect(productHsnWarning({ saleOk: true, hsnCode: '1234', activeHsnCodeDigitLen: 6 })).toBe(
      'HSN code field must consist solely of digits and be either 6 or 8 in length.',
    );
    expect(productHsnWarning({ saleOk: true, hsnCode: '12345', activeHsnCodeDigitLen: 4 })).toBe(
      'HSN code field must consist solely of digits and be either 4, 6 or 8 in length.',
    );
    expect(productHsnWarning({ saleOk: true, hsnCode: '12345678', activeHsnCodeDigitLen: 8 })).toBe(
      null,
    );
    expect(productHsnWarning({ saleOk: false, hsnCode: '12', activeHsnCodeDigitLen: 4 })).toBe(
      null,
    );
    expect(productHsnWarning({ saleOk: true, hsnCode: null, activeHsnCodeDigitLen: 4 })).toBe(null);
    expect(productHsnWarning({ saleOk: true, hsnCode: '12', activeHsnCodeDigitLen: 0 })).toBe(null);
  });

  test('invalid invoice HSN line selection', () => {
    const lines = [
      { id: 1, originId: 10, displayType: 'product', taxIds: [1], hsnCode: '1234' },
      { id: 2, originId: 11, displayType: 'product', taxIds: [1], hsnCode: '123456' },
      { id: 3, originId: 12, displayType: 'tax', taxIds: [1], hsnCode: '12' },
      { id: 4, originId: null, displayType: 'product', taxIds: [1], hsnCode: '12' },
      { id: 5, originId: 15, displayType: 'product', taxIds: [], hsnCode: '12' },
      { id: 6, originId: 16, displayType: 'product', taxIds: [1], hsnCode: '12A' },
    ];
    const base = {
      registrationType: 'regular' as const,
      hsnCodeDigit: '6',
      disableB2cHsnReporting: false,
      gstTreatment: 'consumer',
      b2bTreatments: [
        'regular',
        'composition',
        'deemed_export',
        'uin_holders',
        'special_economic_zone',
      ],
    };
    expect(invalidInvoiceHsnLineIds(lines, base)).toEqual([10, 16]);
    // B2C HSN reporting disabled: unregistered/consumer lines are skipped.
    expect(invalidInvoiceHsnLineIds(lines, { ...base, disableB2cHsnReporting: true })).toEqual([]);
    expect(
      invalidInvoiceHsnLineIds(lines, {
        ...base,
        disableB2cHsnReporting: true,
        gstTreatment: 'regular',
      }),
    ).toEqual([10, 16]);
    expect(invalidInvoiceHsnLineIds(lines, { ...base, registrationType: 'composition' })).toEqual(
      [],
    );
    expect(invalidInvoiceHsnLineIds(lines, { ...base, hsnCodeDigit: null })).toEqual([]);
  });
});
