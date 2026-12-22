import { describe, expect, test } from 'bun:test';

import { getAeItemType, getAeLineErrors, getAeLineItemValues } from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/product_product.py and
// account_move_line.py (Odoo 20 @ 67611077d3ee).

describe('item type (product_product.py:7-17)', () => {
  test('a good and service product is B', () => {
    expect(getAeItemType({ isGoodAndService: true })).toBe('B');
  });

  test('no HS or service accounting code gives false', () => {
    expect(getAeItemType({})).toBe(false);
    expect(getAeItemType({ productType: 'service' })).toBe(false);
  });

  test('a service is S, anything else with a code is G', () => {
    expect(getAeItemType({ productType: 'service', serviceAccountingCode: '998596' })).toBe('S');
    expect(getAeItemType({ productType: 'consu', hsCode: '7214' })).toBe('G');
    expect(getAeItemType({ productType: 'product', hsCode: '7214' })).toBe('G');
  });
});

describe('line item values (account_move_line.py:52-62)', () => {
  const product = {
    isGoodAndService: false,
    goodsServiceType: 'DL8.48.8.1',
    hsCode: '7214',
    serviceAccountingCode: null,
    productType: 'consu',
  };

  test('a product line of a draft AE invoice follows its product', () => {
    expect(
      getAeLineItemValues({
        product,
        displayType: 'product',
        moveCountryCode: 'AE',
        parentState: 'draft',
      }),
    ).toEqual({
      itemType: 'G',
      goodsServiceType: 'DL8.48.8.1',
      hsCode: '7214',
      serviceAccountingCode: null,
    });
  });

  test('other display types, countries and posted moves are left alone', () => {
    expect(
      getAeLineItemValues({
        product,
        displayType: 'line_section',
        moveCountryCode: 'AE',
        parentState: 'draft',
      }),
    ).toBeNull();
    expect(
      getAeLineItemValues({
        product,
        displayType: 'product',
        moveCountryCode: 'SA',
        parentState: 'draft',
      }),
    ).toBeNull();
    expect(
      getAeLineItemValues({
        product,
        displayType: 'product',
        moveCountryCode: 'AE',
        parentState: 'posted',
      }),
    ).toBeNull();
    expect(
      getAeLineItemValues({
        product: null,
        displayType: 'product',
        moveCountryCode: 'AE',
        parentState: 'draft',
      }),
    ).toBeNull();
  });
});

describe('line errors (account_move_line.py:64-80)', () => {
  const tax = ['tax_5'];

  test('non-product lines are not checked', () => {
    expect(getAeLineErrors({ displayType: 'line_note' })).toEqual([]);
  });

  test('a product line needs a tax', () => {
    expect(getAeLineErrors({ displayType: 'product', taxIds: [] })).toEqual([
      {
        message: 'Please set a tax on the invoice line(s).',
        errorCode: 'l10n_ae_pint_line_tax_missing',
        level: 'danger',
      },
    ]);
  });

  test('goods need an HS code', () => {
    expect(
      getAeLineErrors({ displayType: 'product', taxIds: tax, itemType: 'G' }).map(
        (error) => error.errorCode,
      ),
    ).toEqual(['l10n_ae_pint_line_classification_code_missing']);
    expect(
      getAeLineErrors({
        displayType: 'product',
        taxIds: tax,
        itemType: 'G',
        hsCode: '7214',
      }),
    ).toEqual([]);
  });

  test('services need a service accounting code', () => {
    expect(
      getAeLineErrors({ displayType: 'product', taxIds: tax, itemType: 'S' }).map(
        (error) => error.errorCode,
      ),
    ).toEqual(['l10n_ae_pint_line_service_accounting_code_missing']);
  });

  test('both need one of each', () => {
    expect(
      getAeLineErrors({ displayType: 'product', taxIds: tax, itemType: 'B' }).map(
        (error) => error.errorCode,
      ),
    ).toEqual([
      'l10n_ae_pint_line_classification_code_missing',
      'l10n_ae_pint_line_service_accounting_code_missing',
    ]);
  });

  test('without an item type only the tax is checked', () => {
    expect(getAeLineErrors({ displayType: 'product', taxIds: tax, itemType: false })).toEqual([]);
  });
});
