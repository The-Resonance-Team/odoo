import { describe, expect, test } from 'bun:test';

import {
  computeCurrencyVals,
  needPartyTaxSchemeNodes,
  sgTaxCategoryGroupingKey,
  ublDefaultTaxCategoryGroupingKey,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/.

const context = { customer: { countryCode: 'FR' }, supplier: { countryCode: 'FR' } };

describe('format-specific grouping overrides', () => {
  test('currency values follow the company-currency flag (account_edi_xml_ubl_20.py:515-521)', () => {
    expect(
      computeCurrencyVals({
        useCompanyCurrency: false,
        currency: { decimalPlaces: 2, name: 'EUR' },
        companyCurrency: { decimalPlaces: 3, name: 'USD' },
      }),
    ).toEqual({ currencySuffix: '_currency', currencyDp: 2, currencyName: 'EUR' });
    expect(
      computeCurrencyVals({
        useCompanyCurrency: true,
        currency: { decimalPlaces: 2, name: 'EUR' },
        companyCurrency: { decimalPlaces: 3, name: 'USD' },
      }),
    ).toEqual({ currencySuffix: '', currencyDp: 3, currencyName: 'USD' });
  });

  test('Singapore uses ZR/SR and clears the exemption reason (account_edi_xml_ubl_sg.py:29-44)', () => {
    const key = ublDefaultTaxCategoryGroupingKey({}, null, context);
    expect(key).toBeDefined();
    if (!key) {
      return;
    }
    expect(sgTaxCategoryGroupingKey(key, null)).toEqual({
      ...key,
      taxCategoryCode: 'ZR',
      taxExemptionReason: null,
      taxExemptionReasonCode: null,
    });
    expect(
      sgTaxCategoryGroupingKey(key, { tax: { amountType: 'percent', amount: 20 } })
        ?.taxCategoryCode,
    ).toBe('SR');
    expect(sgTaxCategoryGroupingKey(undefined, null)).toBeUndefined();
  });

  test('no party tax scheme for the not-subject category (account_edi_ubl_cen_en16931.py:82-93)', () => {
    expect(
      needPartyTaxSchemeNodes({
        hasTaxCategoryCodeField: true,
        taxCategoryCodes: ['O'],
        superNeeded: true,
      }),
    ).toBe(false);
    expect(
      needPartyTaxSchemeNodes({
        hasTaxCategoryCodeField: true,
        taxCategoryCodes: ['S'],
        superNeeded: true,
      }),
    ).toBe(true);
    expect(
      needPartyTaxSchemeNodes({
        hasTaxCategoryCodeField: false,
        taxCategoryCodes: ['O'],
        superNeeded: true,
      }),
    ).toBe(true);
    expect(
      needPartyTaxSchemeNodes({
        hasTaxCategoryCodeField: true,
        taxCategoryCodes: ['O'],
        superNeeded: false,
      }),
    ).toBe(false);
  });
});
