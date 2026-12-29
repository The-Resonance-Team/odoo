import { describe, expect, test } from 'bun:test';

import {
  extractUrlParams,
  formatAmountValue,
  formatPartnerAddress,
  splitPartnerName,
} from '@odoo/addon-payment-mollie';

// Ported from odoo-old/addons/payment/utils.py and payment_transaction.py.
describe('formatPartnerAddress', () => {
  test('joins street and street2 with a space', () => {
    expect(formatPartnerAddress('Huge Street', '2/543')).toBe('Huge Street 2/543');
    expect(formatPartnerAddress('Huge Street', '')).toBe('Huge Street');
    expect(formatPartnerAddress('', '2/543')).toBe('2/543');
    expect(formatPartnerAddress(null, undefined)).toBe('');
  });
});

describe('splitPartnerName', () => {
  test('splits the last word as the family name', () => {
    expect(splitPartnerName('Norbert Buyer')).toEqual(['Norbert', 'Buyer']);
    expect(splitPartnerName('Norbert de Buyer')).toEqual(['Norbert de', 'Buyer']);
  });

  test('a single word is the given name', () => {
    expect(splitPartnerName('Norbert')).toEqual(['Norbert', '']);
  });

  test('ignores extra whitespace', () => {
    expect(splitPartnerName('  Norbert   Buyer ')).toEqual(['Norbert', 'Buyer']);
  });

  test('an empty name raises like parts[-1]', () => {
    expect(() => splitPartnerName('   ')).toThrow();
  });
});

describe('extractUrlParams', () => {
  test('decodes the query string', () => {
    expect(
      extractUrlParams('https://www.mollie.com/checkout/select-method/abc?method=bancontact'),
    ).toEqual({ method: 'bancontact' });
  });

  test('drops blank values and keeps the last duplicate', () => {
    expect(extractUrlParams('https://x.test/p?a=1&a=2&b=&c')).toEqual({ a: '2' });
  });

  test('decodes percent escapes and plus signs', () => {
    expect(extractUrlParams('/p?name=Norbert+Buyer&city=Sin%20City')).toEqual({
      name: 'Norbert Buyer',
      city: 'Sin City',
    });
  });

  test('ignores the fragment and a missing query', () => {
    expect(extractUrlParams('https://x.test/p#?a=1')).toEqual({});
    expect(extractUrlParams('https://x.test/p')).toEqual({});
  });
});

describe('formatAmountValue', () => {
  test('formats at the currency minor units', () => {
    expect(formatAmountValue(1111.11, 2)).toBe('1111.11');
    expect(formatAmountValue(100, 2)).toBe('100.00');
    expect(formatAmountValue(0, 2)).toBe('0.00');
  });

  test('rounds like Python %.*f: the exact binary value, ties to even', () => {
    expect(formatAmountValue(0.125, 2)).toBe('0.12');
    expect(formatAmountValue(2.675, 2)).toBe('2.67');
  });
});
