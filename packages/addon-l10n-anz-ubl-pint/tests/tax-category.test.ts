import { describe, expect, test } from 'bun:test';

import { pintAnzTaxCategoryGroupingKey } from '@odoo/addon-l10n-anz-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py:35-56.
const FR_CONTEXT = { customer: { countryCode: 'FR' }, supplier: { countryCode: 'FR' } };
const PERCENT_10 = { tax: { amountType: 'percent', amount: 10 } };

describe('PINT A-NZ tax category grouping key', () => {
  test('a GST-registered supplier keeps the base key', () => {
    const key = pintAnzTaxCategoryGroupingKey({}, PERCENT_10, FR_CONTEXT, {
      isGstRegistered: true,
    });
    expect(key).toMatchObject({ taxCategoryCode: 'S', percent: 10 });
  });

  test('a supplier not registered for GST is remapped to O, keeping the percent', () => {
    const key = pintAnzTaxCategoryGroupingKey({}, PERCENT_10, FR_CONTEXT, {
      isGstRegistered: false,
    });
    expect(key).toMatchObject({ taxCategoryCode: 'O', percent: 10 });
  });

  test('a remapped zero percent becomes an explicit null [aligned-ibrp-o-05-aunz]', () => {
    const zero = { tax: { amountType: 'percent', amount: 0 } };
    const key = pintAnzTaxCategoryGroupingKey({}, zero, FR_CONTEXT, { isGstRegistered: false });
    expect(key).toMatchObject({ taxCategoryCode: 'O', percent: null });
  });

  test('no tax data is a 0% exempt key, remapped to O with a null percent', () => {
    const key = pintAnzTaxCategoryGroupingKey({}, null, FR_CONTEXT, { isGstRegistered: false });
    expect(key?.taxCategoryCode).toBe('O');
    expect(key?.percent).toBeNull();
  });

  test('a non-percentage tax has no key, so it is never remapped', () => {
    const fixed = { tax: { amountType: 'fixed', amount: 5 } };
    expect(
      pintAnzTaxCategoryGroupingKey({}, fixed, FR_CONTEXT, { isGstRegistered: false }),
    ).toBeUndefined();
  });

  test('the base key is not mutated by the remap', () => {
    const first = pintAnzTaxCategoryGroupingKey({}, PERCENT_10, FR_CONTEXT, {
      isGstRegistered: false,
    });
    const second = pintAnzTaxCategoryGroupingKey({}, PERCENT_10, FR_CONTEXT, {
      isGstRegistered: true,
    });
    expect(first?.taxCategoryCode).toBe('O');
    expect(second?.taxCategoryCode).toBe('S');
  });
});
