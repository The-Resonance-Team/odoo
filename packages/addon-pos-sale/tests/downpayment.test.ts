// Odoo 20 source: odoo-old/addons/pos_sale/static/src/app/services/pos_store.js
// and static/src/app/models/pos_order_line.js (pinned 67611077d3ee).
import { describe, expect, test } from 'bun:test';

import {
  buildDownPaymentDetails,
  computeDownPaymentAmount,
  computePosLineUnitPrice,
  computeSaleDetails,
  getConvertedQuantityFromSaleOrderLine,
  ignoredProductIdsForTotalDiscount,
  isSaleOrderLineNote,
  parseDownPaymentDetails,
  prepareSaleLineExtraValuesForTaxes,
  resolveOrderDisplayProductName,
} from '../index';

describe('getConvertedQuantityFromSaleOrderLine (pos_store.js)', () => {
  test('the quantity to move is ordered minus invoiced', () => {
    expect(getConvertedQuantityFromSaleOrderLine({ product_uom_qty: 12, qty_invoiced: 2 })).toBe(
      10,
    );
  });
});

describe('isSaleOrderLineNote (pos_store.js)', () => {
  test('only line_note is a note', () => {
    expect(isSaleOrderLineNote({ displayType: 'line_note' })).toBe(true);
    expect(isSaleOrderLineNote({ displayType: 'line_section' })).toBe(false);
    expect(isSaleOrderLineNote({})).toBe(false);
  });
});

describe('parseDownPaymentDetails (pos_order_line.js saleDetails)', () => {
  test('a JSON array is parsed', () => {
    expect(parseDownPaymentDetails('[{"product_name":"A","total":5}]')).toEqual([
      { product_name: 'A', total: 5 },
    ]);
  });

  test('a Python literal is not JSON and yields no details', () => {
    expect(parseDownPaymentDetails("[{'product_name': 'A'}]")).toBeNull();
  });

  test('a non-array JSON value yields no details', () => {
    expect(parseDownPaymentDetails('{"product_name":"A"}')).toBeNull();
  });

  test('an already parsed array is returned', () => {
    expect(parseDownPaymentDetails([{ product_name: 'A' }])).toEqual([{ product_name: 'A' }]);
  });

  test('a missing value yields no details', () => {
    expect(parseDownPaymentDetails(undefined)).toBeNull();
  });
});

describe('computeSaleDetails (pos_order_line.js saleDetails)', () => {
  test('the total is formatted by the caller currency formatter', () => {
    const [detail] = computeSaleDetails(
      [{ product_name: 'A', product_uom_qty: 2, total: 5 }],
      (amount) => `${amount}.00`,
    );
    expect(detail).toEqual({ product_name: 'A', product_uom_qty: 2, total: '5.00' });
  });
});

describe('resolveOrderDisplayProductName (pos_order_line.js)', () => {
  test('the default product shows the sale order line name', () => {
    expect(
      resolveOrderDisplayProductName({ isDefaultProduct: true, saleOrderLineName: 'SOL' }),
    ).toEqual({ name: 'SOL', attributeString: '' });
  });

  test('another product defers to the super getter', () => {
    expect(
      resolveOrderDisplayProductName({ isDefaultProduct: false, saleOrderLineName: 'SOL' }),
    ).toBeNull();
  });
});

describe('computePosLineUnitPrice (pos_order_line.js setUnitPrice)', () => {
  test('a sale order line keeps the full price without rounding', () => {
    expect(computePosLineUnitPrice({ price: '10.555', isSaleOrderLine: true, superPrice: 1 })).toBe(
      10.555,
    );
  });

  test('another line uses the super price', () => {
    expect(
      computePosLineUnitPrice({ price: '10.555', isSaleOrderLine: false, superPrice: 7 }),
    ).toBe(7);
  });

  test('a non-numeric price parses to zero', () => {
    expect(computePosLineUnitPrice({ price: 'abc', isSaleOrderLine: true, superPrice: 7 })).toBe(0);
    expect(computePosLineUnitPrice({ price: '', isSaleOrderLine: true, superPrice: 7 })).toBe(0);
  });

  test('a numeric prefix is parsed like parseFloat', () => {
    expect(computePosLineUnitPrice({ price: '10abc', isSaleOrderLine: true, superPrice: 7 })).toBe(
      10,
    );
  });
});

describe('prepareSaleLineExtraValuesForTaxes (pos_store.js)', () => {
  test('a down payment line carries quantity -1 and reversed tax data', () => {
    expect(
      prepareSaleLineExtraValuesForTaxes({
        isDownpayment: true,
        productUomQty: 5,
        taxIds: [1, 2],
        partnerId: 3,
        productId: 4,
        extraTaxData: { quantity: 5 },
        currencyId: 6,
        reverseExtraTaxData: (data) => ({ reversed: data }),
      }),
    ).toEqual({
      currency_id: 6,
      quantity: -1,
      tax_ids: [1, 2],
      partner_id: 3,
      product_id: 4,
      extra_tax_data: { reversed: { quantity: 5 } },
    });
  });

  test('a normal line keeps its quantity and tax data', () => {
    const data = { quantity: 5 };
    expect(
      prepareSaleLineExtraValuesForTaxes({
        isDownpayment: false,
        productUomQty: 5,
        taxIds: [],
        partnerId: null,
        productId: null,
        extraTaxData: data,
        currencyId: 6,
        reverseExtraTaxData: () => {
          throw new Error('must not be called');
        },
      }),
    ).toEqual({
      currency_id: 6,
      quantity: 5,
      tax_ids: [],
      partner_id: null,
      product_id: null,
      extra_tax_data: data,
    });
  });
});

describe('computeDownPaymentAmount (pos_store.js downPaymentSO)', () => {
  test('a percentage is applied to the base amount', () => {
    expect(computeDownPaymentAmount(200, 10, true)).toBe(20);
  });

  test('a fixed amount is kept', () => {
    expect(computeDownPaymentAmount(200, 10, false)).toBe(10);
  });
});

const saleOrderLine = {
  productId: 7,
  taxIds: [1, 2],
  productName: 'Product A',
  productUomQty: 1,
  priceUnit: 100,
  priceTotal: 110,
};

describe('buildDownPaymentDetails (pos_store.js addDownPaymentProductOrderlineToOrder)', () => {
  test('sale order lines with the same tax set are detailed', () => {
    expect(
      buildDownPaymentDetails({
        baseLineTaxIds: [1, 2],
        saleOrderLines: [saleOrderLine],
        downPaymentProductId: 5,
        percentageValue: 20,
      }),
    ).toEqual([
      {
        product_name: 'Product A',
        product_uom_qty: 1,
        price_unit: 100,
        total: 110,
        percentage_value: 20,
      },
    ]);
  });

  test('the tax order does not matter but the set does', () => {
    expect(
      buildDownPaymentDetails({
        baseLineTaxIds: [2, 1],
        saleOrderLines: [saleOrderLine],
        downPaymentProductId: 5,
        percentageValue: 0,
      }),
    ).toHaveLength(1);
    expect(
      buildDownPaymentDetails({
        baseLineTaxIds: [1],
        saleOrderLines: [saleOrderLine],
        downPaymentProductId: 5,
        percentageValue: 0,
      }),
    ).toEqual([]);
  });

  test('a productless line and the down payment product are skipped', () => {
    expect(
      buildDownPaymentDetails({
        baseLineTaxIds: [1, 2],
        saleOrderLines: [
          { ...saleOrderLine, productId: null },
          { ...saleOrderLine, productId: 5 },
        ],
        downPaymentProductId: 5,
        percentageValue: 0,
      }),
    ).toEqual([]);
  });
});

describe('ignoredProductIdsForTotalDiscount (pos_order.js)', () => {
  test('the down payment product is excluded from the total discount', () => {
    expect(ignoredProductIdsForTotalDiscount([1, 2], 3)).toEqual([1, 2, 3]);
  });

  test('without a down payment product the list is copied', () => {
    const base = [1, 2];
    const result = ignoredProductIdsForTotalDiscount(base, null);
    expect(result).toEqual([1, 2]);
    expect(result).not.toBe(base);
  });
});
