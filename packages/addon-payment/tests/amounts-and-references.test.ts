import { describe, expect, test } from 'bun:test';

import {
  COUNTRY_NUMERIC_CODES,
  CURRENCY_MINOR_UNITS,
  computeReference,
  currencyMinorUnits,
  extractUrlParams,
  formatPartnerAddress,
  getLanguageCode,
  matchesSqlLike,
  normalizeReferencePrefix,
  singularizeReferencePrefix,
  splitPartnerName,
  toMajorCurrencyUnits,
  toMinorCurrencyUnits,
} from '../index';

// Expected values are transcribed from Odoo 20 addons/payment/const.py,
// utils.py and the payment_transaction.py reference algorithm. Dates are
// frozen from Odoo's test_flows.py freeze_time("2011-11-02 12:00:21").

const EURO = { name: 'EUR', decimalPlaces: 2 };

describe('ISO tables (const.py)', () => {
  test('currency minor units come from the ISO 4217 table', () => {
    expect(CURRENCY_MINOR_UNITS.EUR).toBe(2);
    expect(CURRENCY_MINOR_UNITS.JPY).toBe(0);
    expect(CURRENCY_MINOR_UNITS.BHD).toBe(3);
    expect(CURRENCY_MINOR_UNITS.CLF).toBe(4);
    expect(CURRENCY_MINOR_UNITS.VND).toBe(0);
    expect(currencyMinorUnits('EUR', 3)).toBe(2);
    expect(currencyMinorUnits('XXX', 3)).toBe(3);
  });

  test('country numeric codes are zero-padded strings', () => {
    expect(COUNTRY_NUMERIC_CODES.AF).toBe('004');
    expect(COUNTRY_NUMERIC_CODES.BE).toBe('056');
    expect(COUNTRY_NUMERIC_CODES.US).toBe('840');
    expect(COUNTRY_NUMERIC_CODES.VN).toBe('704');
    expect(Object.keys(COUNTRY_NUMERIC_CODES)).toHaveLength(246);
  });
});

describe('currency unit conversion (utils.py:193-231)', () => {
  test('minor to major divides by the ISO decimals', () => {
    expect(toMajorCurrencyUnits(1234, EURO)).toBe(12.34);
    expect(toMajorCurrencyUnits(1234, { name: 'JPY', decimalPlaces: 2 })).toBe(1234);
    expect(toMajorCurrencyUnits(1234, undefined, 3)).toBe(1.234);
  });

  test('major to minor multiplies and rounds down', () => {
    expect(toMinorCurrencyUnits(12.34, EURO)).toBe(1234);
    expect(toMinorCurrencyUnits(12.99, { name: 'JPY', decimalPlaces: 2 })).toBe(12);
    expect(toMinorCurrencyUnits(12.3456, { name: 'BHD', decimalPlaces: 2 })).toBe(12345);
    expect(toMinorCurrencyUnits(12.3456, undefined, 2)).toBe(1234);
  });

  test('a currency is required without an arbitrary decimal number', () => {
    expect(() => toMajorCurrencyUnits(1234)).toThrow();
    expect(() => toMinorCurrencyUnits(12.34)).toThrow();
  });
});

describe('language code (utils.py:209-231)', () => {
  const mapping = { fr_BE: 'fr-be', fr: 'fr', en: 'en' };

  test('exact language tag wins', () => {
    expect(getLanguageCode('fr_BE', mapping)).toBe('fr-be');
  });

  test('country part is the second choice', () => {
    expect(getLanguageCode('fr_CA', mapping)).toBe('fr');
  });

  test('fallback is the last choice', () => {
    expect(getLanguageCode('de_DE', mapping)).toBe('en');
    expect(getLanguageCode('de_DE', {})).toBeUndefined();
  });
});

describe('partner values (utils.py:236-261)', () => {
  test('address parts are joined and stripped', () => {
    expect(formatPartnerAddress('Huge Street', '2/543')).toBe('Huge Street 2/543');
    expect(formatPartnerAddress('Huge Street', null)).toBe('Huge Street');
    expect(formatPartnerAddress(null, null)).toBe('');
  });

  test('a partner name splits on the last whitespace run', () => {
    expect(splitPartnerName('Norbert Buyer')).toEqual(['Norbert', 'Buyer']);
    expect(splitPartnerName('Cher')).toEqual(['Cher', '']);
    expect(splitPartnerName('Jean Claude Van Damme')).toEqual(['Jean Claude Van', 'Damme']);
  });

  test('an empty name raises like the Python IndexError', () => {
    expect(() => splitPartnerName('   ')).toThrow(RangeError);
  });
});

describe('URL parameters (utils.py:128-145)', () => {
  test('query pairs decode into a dict, last duplicate wins', () => {
    expect(extractUrlParams('https://x.test/pay?a=1&b=two+words&a=3')).toEqual({
      a: '3',
      b: 'two words',
    });
  });

  test('blank values are dropped like parse_qsl defaults', () => {
    expect(extractUrlParams('/pay?a=&b=1&c')).toEqual({ b: '1' });
  });

  test('no query means no parameters', () => {
    expect(extractUrlParams('https://x.test/pay')).toEqual({});
    expect(extractUrlParams('https://x.test/pay#fragment?x=1')).toEqual({});
  });
});

describe('reference prefix (utils.py:148-190)', () => {
  const frozen = new Date('2011-11-02T12:00:21Z');

  test('the datetime suffix is UTC and 14 digits', () => {
    expect(singularizeReferencePrefix(frozen)).toBe('tx-20111102120021');
    expect(singularizeReferencePrefix(frozen, 'pay', '_')).toBe('pay_20111102120021');
    expect(singularizeReferencePrefix(frozen, null)).toBe('tx-20111102120021');
  });

  test('maxLength truncates the prefix to keep the datetime', () => {
    expect(singularizeReferencePrefix(frozen, 'abcdefghij', '-', 20)).toBe('abcde-20111102120021');
    expect(() => singularizeReferencePrefix(frozen, 'tx', '-', 10)).toThrow(RangeError);
  });

  test('prefixes are transliterated to ASCII', () => {
    expect(normalizeReferencePrefix('café')).toBe('cafe');
    expect(normalizeReferencePrefix('INV-1')).toBe('INV-1');
  });

  test('SQL LIKE wildcards are honoured in the prefilter', () => {
    expect(matchesSqlLike('aXb-1', 'a_b-%')).toBe(true);
    expect(matchesSqlLike('a.b-1', 'a_b-%')).toBe(true);
    expect(matchesSqlLike('ab-1', 'a.b-%')).toBe(false);
    expect(matchesSqlLike('a.b-1', 'a.b-%')).toBe(true);
  });
});

describe('compute reference (payment_transaction.py:486-579)', () => {
  const frozen = new Date('2011-11-02T12:00:21Z');

  test('a free prefix is used as-is', () => {
    expect(computeReference({ prefix: 'example', existingReferences: [], now: frozen })).toBe(
      'example',
    );
  });

  test('a colliding prefix gets the next sequence number', () => {
    expect(
      computeReference({
        prefix: 'example',
        existingReferences: ['example'],
        now: frozen,
      }),
    ).toBe('example-1');
    expect(
      computeReference({
        prefix: 'example',
        existingReferences: ['example', 'example-1', 'example-2'],
        now: frozen,
      }),
    ).toBe('example-3');
  });

  test('non-sequence references sharing the prefix do not raise the sequence', () => {
    expect(
      computeReference({
        prefix: 'example',
        existingReferences: ['example', 'example-ref'],
        now: frozen,
      }),
    ).toBe('example-1');
  });

  test('the regex is escaped and the SQL prefilter is not', () => {
    expect(
      computeReference({
        prefix: 'a.b',
        existingReferences: ['a.b'],
        now: frozen,
      }),
    ).toBe('a.b-1');
    // LIKE treats _ as any character, so aXb-9 is scanned; the regex then
    // rejects it and the sequence stays at 1, exactly like Odoo.
    expect(
      computeReference({
        prefix: 'a_b',
        existingReferences: ['a_b', 'aXb-9'],
        now: frozen,
      }),
    ).toBe('a_b-1');
  });

  test('custom separators are escaped in the regex', () => {
    expect(
      computeReference({
        prefix: 'x',
        separator: '+',
        existingReferences: ['x', 'x+4'],
        now: frozen,
      }),
    ).toBe('x+5');
  });

  test('prefixFromValues is used when no prefix is given', () => {
    expect(
      computeReference({
        prefix: null,
        prefixFromValues: 'INV1-INV2',
        existingReferences: ['INV1-INV2'],
        now: frozen,
      }),
    ).toBe('INV1-INV2-1');
  });

  test('the datetime prefix is the fallback', () => {
    expect(computeReference({ existingReferences: [], now: frozen })).toBe('tx-20111102120021');
  });
});
