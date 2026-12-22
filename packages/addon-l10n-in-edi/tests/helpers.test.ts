import { describe, expect, test } from 'bun:test';

import {
  TEST_GST_NUMBER,
  TEST_GST_NUMBER_BVM,
  documentDateString,
  extractDigits,
  getTaxDetailsByLineCode,
  isServiceHsn,
  isValidGstin,
  roundValue,
} from '@odoo/addon-l10n-in-edi';

import { makeTaxEntry, makeTaxMap } from './fixtures';

// Ported from odoo-old/addons/l10n_in/models/account_invoice.py:559-593,
// odoo-old/addons/l10n_in/models/res_partner.py:14-15, 240-248 and
// odoo-old/odoo/addons/base/models/res_partner.py:2089-2102
// (Odoo 20 @ 67611077d3ee).

describe('isValidGstin', () => {
  test('all six GSTIN formats are accepted', () => {
    for (const vat of [
      '24AAGCC7144L6ZE', // normal/composite/casual
      '1234ABC12345UN1', // UN/ON body
      '1234ABC12345XYZ', // revised NRI
      '1234ABC12345NR1', // NRI
      '12ABCD11234A1DK', // TDS
      '12ABCAB1234A1C1', // TCS
    ]) {
      expect(isValidGstin(vat)).toBe(true);
    }
  });

  test('the EDI test numbers are always valid', () => {
    expect(isValidGstin(TEST_GST_NUMBER)).toBe(true);
    expect(isValidGstin(TEST_GST_NUMBER_BVM)).toBe(true);
  });

  test('empty, short and malformed values are invalid', () => {
    for (const vat of [
      null,
      undefined,
      '',
      '24AAGCC7144L6Z',
      '24AAGCC7144L6Z!',
      '24aagcc7144l6ze',
    ]) {
      expect(isValidGstin(vat)).toBe(false);
    }
  });
});

describe('digit and rounding helpers', () => {
  test('extractDigits concatenates digit runs', () => {
    expect(extractDigits('12-AB 34')).toBe('1234');
    expect(extractDigits(null)).toBe('');
    expect(extractDigits('abc')).toBe('');
  });

  test('isServiceHsn is the 99 prefix of the digits', () => {
    expect(isServiceHsn('99AB')).toBe(true);
    expect(isServiceHsn('98AB')).toBe(false);
    expect(isServiceHsn(null)).toBe(false);
  });

  test('roundValue is HALF-UP json_float_round', () => {
    expect(roundValue(2.675)).toBe(2.68);
    expect(roundValue(2.345)).toBe(2.35);
    expect(roundValue(-2.675)).toBe(-2.68);
    expect(roundValue(1.005)).toBe(1.01);
    expect(roundValue(1.2345, 3)).toBe(1.235);
    expect(roundValue(0)).toBe(0);
  });
});

describe('getTaxDetailsByLineCode', () => {
  test('keeps the first rate, sums amounts and flags reverse charge', () => {
    const details = getTaxDetailsByLineCode(
      makeTaxMap([
        makeTaxEntry('cgst', 10, { taxRate: 2.5, taxAmountCurrency: 12 }),
        makeTaxEntry('cgst', 5, { taxRate: 6, taxAmountCurrency: 6 }),
        makeTaxEntry('igst', 7, { taxRate: 18, isReverseCharge: true }),
      ]),
    );
    expect(details).toEqual({
      is_reverse_charge: true,
      cgst_rate: 2.5,
      cgst_amount: 15,
      cgst_amount_currency: 18,
      igst_rate: 18,
      igst_amount: 7,
      igst_amount_currency: 7,
    });
  });

  test('an empty map gives an empty result', () => {
    expect(getTaxDetailsByLineCode({})).toEqual({});
  });
});

describe('documentDateString', () => {
  test('formats dates as DD/MM/YYYY', () => {
    expect(documentDateString('2019-01-01')).toBe('01/01/2019');
    expect(documentDateString('2023-12-25T10:00:00Z')).toBe('25/12/2023');
    expect(documentDateString(new Date(Date.UTC(2023, 11, 25)))).toBe('25/12/2023');
  });

  test('an unset date is null', () => {
    expect(documentDateString(null)).toBeNull();
    expect(documentDateString(undefined)).toBeNull();
    expect(documentDateString('')).toBeNull();
  });

  test('an invalid date throws RangeError', () => {
    expect(() => documentDateString('not a date')).toThrow(RangeError);
    expect(() => documentDateString(new Date('invalid'))).toThrow(RangeError);
  });
});
