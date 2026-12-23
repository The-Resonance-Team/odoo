// Odoo 20 source: odoo-old/addons/sale_edi_ubl/models/product_product.py
// (_get_product_domain_search_order :12-30, the two retrieval criteria :33-40,
// _get_retrieval_product_search_plan :42-48). The base search order priorities
// 5/10/15 are account's product.py:695-711 at the pin.
import { describe, expect, test } from 'bun:test';

import {
  VARIANT_PRODUCT_SEARCH_STEPS,
  getProductDomainSearchOrder,
  getRetrievalProductSearchPlan,
  importRetrieveProductFromVariantBarcode,
  importRetrieveProductFromVariantDefaultCode,
} from '../index';

import type { ProductSearchOrderEntry } from '../index';

const baseDomains: readonly ProductSearchOrderEntry[] = [
  [5, ['barcode', '=', 'BASE-BARCODE']],
  [10, ['default_code', '=', 'BASE-CODE']],
  [15, ['name', '=ilike', 'Base name']],
];

describe('getProductDomainSearchOrder (_get_product_domain_search_order)', () => {
  test('keeps the base order without variant values', () => {
    expect(getProductDomainSearchOrder(baseDomains, {})).toEqual(baseDomains);
  });

  test('a truthy variant default code is inserted at priority 12', () => {
    expect(getProductDomainSearchOrder(baseDomains, { variantDefaultCode: 'V-CODE' })).toEqual([
      [5, ['barcode', '=', 'BASE-BARCODE']],
      [10, ['default_code', '=', 'BASE-CODE']],
      [12, ['default_code', '=', 'V-CODE']],
      [15, ['name', '=ilike', 'Base name']],
    ]);
  });

  test('a truthy variant barcode is inserted at priority 14', () => {
    expect(getProductDomainSearchOrder(baseDomains, { variantBarcode: 'V-BARCODE' })).toEqual([
      [5, ['barcode', '=', 'BASE-BARCODE']],
      [10, ['default_code', '=', 'BASE-CODE']],
      [14, ['barcode', '=', 'V-BARCODE']],
      [15, ['name', '=ilike', 'Base name']],
    ]);
  });

  test('both variant values keep their sorted priorities', () => {
    const result = getProductDomainSearchOrder(baseDomains, {
      variantDefaultCode: 'V-CODE',
      variantBarcode: 'V-BARCODE',
    });
    expect(result.map((entry) => entry[0])).toEqual([5, 10, 12, 14, 15]);
  });

  test('an empty string is falsy and adds nothing', () => {
    expect(
      getProductDomainSearchOrder(baseDomains, { variantDefaultCode: '', variantBarcode: '' }),
    ).toEqual(baseDomains);
  });

  test('the base order is not mutated', () => {
    const copy = [...baseDomains];
    getProductDomainSearchOrder(baseDomains, { variantDefaultCode: 'V-CODE' });
    expect(baseDomains).toEqual(copy);
  });
});

describe('the variant retrieval criteria', () => {
  test('a variant default code yields its domain criterion', () => {
    expect(importRetrieveProductFromVariantDefaultCode({ variantDefaultCode: 'V-CODE' })).toEqual({
      criteria: [{ domain: [['default_code', '=', 'V-CODE']] }],
    });
  });

  test('a variant barcode yields its domain criterion', () => {
    expect(importRetrieveProductFromVariantBarcode({ variantBarcode: 'V-BARCODE' })).toEqual({
      criteria: [{ domain: [['barcode', '=', 'V-BARCODE']] }],
    });
  });

  test('absent or empty values yield no criterion', () => {
    expect(importRetrieveProductFromVariantDefaultCode({})).toBeUndefined();
    expect(importRetrieveProductFromVariantDefaultCode({ variantDefaultCode: '' })).toBeUndefined();
    expect(importRetrieveProductFromVariantBarcode({})).toBeUndefined();
    expect(importRetrieveProductFromVariantBarcode({ variantBarcode: '' })).toBeUndefined();
  });
});

describe('getRetrievalProductSearchPlan (_get_retrieval_product_search_plan)', () => {
  test('the variant steps are appended after the base plan, unsorted', () => {
    const basePlan = [
      { priority: 10, criterion: 'default_code' },
      { priority: 5, criterion: 'barcode' },
    ];
    expect(getRetrievalProductSearchPlan(basePlan)).toEqual([
      { priority: 10, criterion: 'default_code' },
      { priority: 5, criterion: 'barcode' },
      { priority: 12, criterion: 'variant_default_code' },
      { priority: 14, criterion: 'variant_barcode' },
    ]);
  });

  test('the appended steps are the variant default code then barcode', () => {
    expect(VARIANT_PRODUCT_SEARCH_STEPS).toEqual([
      { priority: 12, criterion: 'variant_default_code' },
      { priority: 14, criterion: 'variant_barcode' },
    ]);
  });
});
