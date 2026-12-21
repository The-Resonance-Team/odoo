import { describe, expect, test } from 'bun:test';

import { computeSeOrgNumber, isSeFiscalCountry } from '@odoo/addon-l10n-se';

describe('Swedish organization number (res_company.py:13-22)', () => {
  test('strips the VAT prefix and check digits and inserts the dash', () => {
    expect(computeSeOrgNumber({ vat: 'SE810354746201', fiscalCountryCode: 'SE' })).toBe(
      '810354-7462',
    );
    expect(computeSeOrgNumber({ vat: 'SE556677889901', fiscalCountryCode: 'SE' })).toBe(
      '556677-8899',
    );
    expect(computeSeOrgNumber({ vat: 'SE 810 354 746 201', fiscalCountryCode: 'SE' })).toBe(
      '810354-7462',
    );
  });

  test('a VAT without a country prefix keeps the same digits', () => {
    expect(computeSeOrgNumber({ vat: '5566778899', fiscalCountryCode: 'SE' })).toBe('556677-88');
    expect(computeSeOrgNumber({ vat: '1234567890', fiscalCountryCode: 'SE' })).toBe('123456-78');
  });

  test('short values keep Python slicing semantics', () => {
    expect(computeSeOrgNumber({ vat: '12345', fiscalCountryCode: 'SE' })).toBe('123-');
    expect(computeSeOrgNumber({ vat: '5', fiscalCountryCode: 'SE' })).toBe('-');
  });

  test('only a Swedish fiscal country with a VAT computes', () => {
    expect(computeSeOrgNumber({ vat: 'SE810354746201', fiscalCountryCode: 'DE' })).toBe('');
    expect(computeSeOrgNumber({ vat: 'SE810354746201', fiscalCountryCode: null })).toBe('');
    expect(computeSeOrgNumber({ vat: '', fiscalCountryCode: 'SE' })).toBe('');
    expect(computeSeOrgNumber({ vat: null, fiscalCountryCode: 'SE' })).toBe('');
  });

  test('Unicode decimal digits survive like Python \\D', () => {
    expect(
      computeSeOrgNumber({
        vat: 'SE\u0668\u0661\u0660\u0663\u0665\u0664\u0667\u0664\u0666\u0662\u0660\u0661',
        fiscalCountryCode: 'SE',
      }),
    ).toBe('\u0668\u0661\u0660\u0663\u0665\u0664-\u0667\u0664\u0666\u0662');
  });

  test('the country helper is the exact SE code', () => {
    expect(isSeFiscalCountry('SE')).toBe(true);
    expect(isSeFiscalCountry('se')).toBe(false);
    expect(isSeFiscalCountry(null)).toBe(false);
  });
});
