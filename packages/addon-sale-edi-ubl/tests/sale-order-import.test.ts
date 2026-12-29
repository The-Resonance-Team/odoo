// Odoo 20 source: odoo-old/addons/sale_edi_ubl/models/sale_edi_xml_ubl_bis3.py
// (_retrieve_line_vals :323-334, _import_product :336-345,
// _retrieve_order_vals :347-390, _import_order_ubl :392-400,
// _get_product_xpaths :402-410).
import { describe, expect, test } from 'bun:test';

import {
  ORDER_ID_XPATH,
  ORDER_LINE_XPATH,
  ORDER_ORIGIN_XPATH,
  SALE_PRODUCT_XPATHS,
  adaptSaleOrderLineVals,
  buildOrderLineCommands,
  getSaleProductXpaths,
  importSaleProduct,
  mergeOrderLinesAndAllowances,
  recomputeImportedSaleLines,
  retrieveSaleLineVals,
  setOrderPartnerId,
  stripOrderNote,
} from '../index';

import type { CustomerProductReference } from '../index';

const references: readonly CustomerProductReference[] = [
  { id: 1, partnerId: 10, productId: 100, customerProductReference: 'REF-A' },
];

describe('getSaleProductXpaths (_get_product_xpaths)', () => {
  const baseXpaths = {
    default_code: './cac:Item/cac:SellersItemIdentification/cbc:ID',
    name: './cac:Item/cbc:Name',
    barcode: './cac:Item/cac:StandardItemIdentification/cbc:ID',
  };

  test('the base xpaths are kept and the three new ones added', () => {
    expect(getSaleProductXpaths(baseXpaths)).toEqual({
      ...baseXpaths,
      variant_barcode: './cac:Item/cac:StandardItemIdentification/cbc:ExtendedID',
      variant_default_code: './cac:Item/cac:SellersItemIdentification/cbc:ExtendedID',
      edi_customer_product_ref: './cac:Item/cac:BuyersItemIdentification/cbc:ID',
    });
  });

  test('the base map is not mutated', () => {
    const copy = { ...baseXpaths };
    getSaleProductXpaths(baseXpaths);
    expect(baseXpaths).toEqual(copy);
  });

  test('the three added xpaths are exported as data', () => {
    expect(SALE_PRODUCT_XPATHS.variant_barcode).toBe(
      './cac:Item/cac:StandardItemIdentification/cbc:ExtendedID',
    );
    expect(SALE_PRODUCT_XPATHS.variant_default_code).toBe(
      './cac:Item/cac:SellersItemIdentification/cbc:ExtendedID',
    );
    expect(SALE_PRODUCT_XPATHS.edi_customer_product_ref).toBe(
      './cac:Item/cac:BuyersItemIdentification/cbc:ID',
    );
  });
});

describe('retrieveSaleLineVals (_retrieve_line_vals)', () => {
  test('quantity is renamed to product_uom_qty', () => {
    const result = retrieveSaleLineVals({ quantity: 2, name: 'Line', product_id: 5 });
    expect(result).toEqual({ product_uom_qty: 2, name: 'Line', product_id: 5 });
    expect('quantity' in result).toBe(false);
  });

  test('a line without product carries the buyer item id', () => {
    const result = retrieveSaleLineVals(
      { quantity: 1, name: 'Line', product_id: null },
      'CUST-REF',
    );
    expect(result.edi_customer_product_ref).toBe('CUST-REF');
  });

  test('a missing buyer item id is null, as _find_value returns None', () => {
    const result = retrieveSaleLineVals({ quantity: 1, product_id: null });
    expect(result.edi_customer_product_ref).toBeNull();
  });

  test('a line with a product keeps its values untouched', () => {
    const result = retrieveSaleLineVals({ quantity: 1, product_id: 5 }, 'CUST-REF');
    expect('edi_customer_product_ref' in result).toBe(false);
  });
});

describe('importSaleProduct (_import_product)', () => {
  test('the usual product wins over the customer reference', () => {
    expect(importSaleProduct(5, references, 10, 'REF-A')).toBe(5);
  });

  test('without a product the customer reference resolves it', () => {
    expect(importSaleProduct(null, references, 10, 'REF-A')).toBe(100);
  });

  test('an unknown reference or no reference yields null', () => {
    expect(importSaleProduct(null, references, 10, 'REF-Z')).toBeNull();
    expect(importSaleProduct(null, references, 10, null)).toBeNull();
    expect(importSaleProduct(null, references, 99, 'REF-A')).toBeNull();
  });
});

describe('_retrieve_order_vals decisions', () => {
  test('the note is dropped', () => {
    expect(stripOrderNote({ note: 'PO terms', partner_id: 1 })).toEqual({ partner_id: 1 });
    expect(stripOrderNote({ partner_id: 1 })).toEqual({ partner_id: 1 });
  });

  test('the partner is only written when one was found', () => {
    expect(setOrderPartnerId({ origin: 'SO/1' }, 9)).toEqual({
      origin: 'SO/1',
      partner_id: 9,
    });
    expect(setOrderPartnerId({ origin: 'SO/1' }, null)).toEqual({ origin: 'SO/1' });
  });

  test('the order and origin xpaths are the Odoo ones', () => {
    expect(ORDER_ID_XPATH).toBe('./{*}ID');
    expect(ORDER_ORIGIN_XPATH).toBe('./{*}QuotationDocumentReference/{*}ID');
    expect(ORDER_LINE_XPATH).toBe('./{*}OrderLine/{*}LineItem');
  });
});

describe('adaptSaleOrderLineVals (the _retrieve_order_vals line loop)', () => {
  test('the deferred dates are dropped and a productless line warns', () => {
    expect(
      adaptSaleOrderLineVals({
        name: 'No product',
        deferred_start_date: '2026-01-05',
        deferred_end_date: '2026-02-05',
        discount: 10,
        price_unit: 5,
      }),
    ).toEqual({
      lineVals: { name: 'No product', price_unit: 5 },
      warning: 'Could not retrieve the product named: No product',
    });
  });

  test('a line with a product does not warn and keeps a zero discount', () => {
    expect(adaptSaleOrderLineVals({ name: 'Line', product_id: 7, discount: 0 })).toEqual({
      lineVals: { name: 'Line', product_id: 7, discount: 0 },
      warning: null,
    });
  });
});

describe('order line assembly', () => {
  test('the allowance lines follow the imported lines', () => {
    expect(mergeOrderLinesAndAllowances([1, 2], [3, 4])).toEqual([1, 2, 3, 4]);
  });

  test('each line becomes a create command', () => {
    expect(buildOrderLineCommands([{ name: 'A' }, { name: 'B' }])).toEqual([
      [0, 0, { name: 'A' }],
      [0, 0, { name: 'B' }],
    ]);
  });
});

describe('recomputeImportedSaleLines (_import_order_ubl)', () => {
  const priceUnitInput = {
    hasOrder: true,
    qtyInvoiced: 0,
    technicalPriceUnit: 10,
    priceUnit: 10,
    currencyRounding: 0.01,
    forceRecompute: true,
    productId: 7,
    productUomId: 3,
    productUomQty: 2,
    pricelistPrice: 42.5,
  };

  test('only lines with a product are recomputed', () => {
    expect(
      recomputeImportedSaleLines([
        { lineId: 1, productId: 7, priceUnitInput },
        { lineId: 2, productId: null, priceUnitInput: { ...priceUnitInput, productId: null } },
      ]),
    ).toEqual([
      {
        lineId: 1,
        priceUnit: { priceUnit: 42.5, technicalPriceUnit: 42.5 },
        recomputeDiscount: true,
      },
    ]);
  });
});
