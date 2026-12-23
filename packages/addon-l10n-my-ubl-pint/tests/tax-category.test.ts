import { describe, expect, test } from 'bun:test';

import { pintMyTaxCategoryGroupingKey } from '@odoo/addon-l10n-my-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:23-49.
// MY is a GST country, so the base key starts with scheme GST and MY forces VAT.
const SST = 'A01-2345-67891012';
const MY_CONTEXT = {
  customer: { countryCode: 'MY' },
  supplier: { countryCode: 'MY', sstRegistrationNumber: SST },
};
const WITHOUT_SST = {
  customer: { countryCode: 'MY' },
  supplier: { countryCode: 'MY', sstRegistrationNumber: null },
};
const PERCENT_10 = { tax: { amountType: 'percent', amount: 10 } };

describe('PINT MY tax category grouping key', () => {
  test('no tax data has no key, unlike the base 0% exempt key', () => {
    expect(pintMyTaxCategoryGroupingKey({}, null, MY_CONTEXT)).toBeUndefined();
  });

  test('an SST-registered supplier with a non-service tax uses SA', () => {
    const key = pintMyTaxCategoryGroupingKey({}, PERCENT_10, MY_CONTEXT);
    expect(key).toMatchObject({ taxCategoryCode: 'SA', percent: 10, schemeId: 'VAT' });
  });

  test('a service tax uses SE', () => {
    const service = { tax: { amountType: 'percent', amount: 8, taxScope: 'service' } };
    const key = pintMyTaxCategoryGroupingKey({}, service, MY_CONTEXT);
    expect(key).toMatchObject({ taxCategoryCode: 'SE', percent: 8, schemeId: 'VAT' });
  });

  test('a zero tax is exempt (E)', () => {
    const zero = { tax: { amountType: 'percent', amount: 0 } };
    const key = pintMyTaxCategoryGroupingKey({}, zero, MY_CONTEXT);
    expect(key).toMatchObject({ taxCategoryCode: 'E', percent: 0, schemeId: 'VAT' });
  });

  test('without an SST number the category is O, keeping the base percent', () => {
    const key = pintMyTaxCategoryGroupingKey({}, PERCENT_10, WITHOUT_SST);
    expect(key).toMatchObject({ taxCategoryCode: 'O', percent: 10, schemeId: 'VAT' });
  });

  test('without an SST number a zero tax is O too (the SST test comes first)', () => {
    const zero = { tax: { amountType: 'percent', amount: 0 } };
    const key = pintMyTaxCategoryGroupingKey({}, zero, WITHOUT_SST);
    expect(key).toMatchObject({ taxCategoryCode: 'O', percent: 0 });
  });

  test('a non-percentage tax has no key, so no category is forced', () => {
    const fixed = { tax: { amountType: 'fixed', amount: 5 } };
    expect(pintMyTaxCategoryGroupingKey({}, fixed, MY_CONTEXT)).toBeUndefined();
  });

  test('a foreign supplier still follows the SST registration, with scheme VAT', () => {
    const context = { customer: { countryCode: 'FR' }, supplier: { countryCode: 'FR' } };
    const key = pintMyTaxCategoryGroupingKey({}, PERCENT_10, context);
    expect(key).toMatchObject({ taxCategoryCode: 'O', schemeId: 'VAT' });
  });

  test('the base key is not mutated by the override', () => {
    const withSst = pintMyTaxCategoryGroupingKey({}, PERCENT_10, MY_CONTEXT);
    const withoutSst = pintMyTaxCategoryGroupingKey({}, PERCENT_10, WITHOUT_SST);
    expect(withSst?.taxCategoryCode).toBe('SA');
    expect(withoutSst?.taxCategoryCode).toBe('O');
  });
});
