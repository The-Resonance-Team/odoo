import { describe, expect, test } from 'bun:test';

import {
  applyProjectToAssignPickingValues,
  applyProjectToNewPickingValues,
  applyProjectToProcurementValues,
  isReinvoicablePolicy,
  prepareSaleLineValues,
  selectSaleInvoicePrice,
  type SaleInvoicePriceInput,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_project_stock/models/stock_move.py:10-77.
// Odoo case: tests/test_reinvoice.py:47-86 (test_picking_reinvoicing).

const costInput: SaleInvoicePriceInput = {
  reinvoicePolicy: 'cost',
  salesPrice: null,
  quantity: 3,
  uomPrecisionDigits: 2,
  standardPrice: 100.0,
  moveCompanyCurrencyId: 1n,
  orderCurrencyId: 1n,
  orderCurrencyRounding: 0.01,
  convertedStandardPrice: null,
};

describe('isReinvoicablePolicy (stock_picking.py:20)', () => {
  test('only sales_price and cost are reinvoicable', () => {
    expect(isReinvoicablePolicy('sales_price')).toBe(true);
    expect(isReinvoicablePolicy('cost')).toBe(true);
    expect(isReinvoicablePolicy('no')).toBe(false);
    expect(isReinvoicablePolicy(false)).toBe(false);
    expect(isReinvoicablePolicy(null)).toBe(false);
  });
});

describe('selectSaleInvoicePrice (_sale_get_invoice_price, :10-37)', () => {
  test('sales_price uses the caller pricelist price', () => {
    expect(
      selectSaleInvoicePrice({
        ...costInput,
        reinvoicePolicy: 'sales_price',
        salesPrice: 500.0,
      }),
    ).toBe(500.0);
  });

  test('cost rounds standard_price in the order currency when currencies match', () => {
    expect(selectSaleInvoicePrice({ ...costInput, standardPrice: 1.234 })).toBe(1.23);
    expect(selectSaleInvoicePrice(costInput)).toBe(100.0);
  });

  test('a zero quantity at Product Unit precision returns 0.0', () => {
    expect(selectSaleInvoicePrice({ ...costInput, quantity: 0.001 })).toBe(0.0);
  });

  test('a zero standard_price skips currency rounding', () => {
    expect(
      selectSaleInvoicePrice({ ...costInput, standardPrice: 0, orderCurrencyRounding: null }),
    ).toBe(0);
  });

  test('different currencies use the caller conversion', () => {
    expect(
      selectSaleInvoicePrice({
        ...costInput,
        orderCurrencyId: 2n,
        convertedStandardPrice: 110.5,
      }),
    ).toBe(110.5);
  });

  test('no company currency returns the raw standard_price', () => {
    expect(
      selectSaleInvoicePrice({
        ...costInput,
        moveCompanyCurrencyId: null,
        orderCurrencyRounding: null,
      }),
    ).toBe(100.0);
  });

  test('fails closed when a required caller value is missing', () => {
    expect(() => selectSaleInvoicePrice({ ...costInput, reinvoicePolicy: 'sales_price' })).toThrow(
      'salesPrice is required',
    );
    expect(() =>
      selectSaleInvoicePrice({
        ...costInput,
        standardPrice: 12,
        orderCurrencyRounding: null,
      }),
    ).toThrow('orderCurrencyRounding is required');
    expect(() => selectSaleInvoicePrice({ ...costInput, orderCurrencyId: 2n })).toThrow(
      'convertedStandardPrice is required',
    );
  });
});

describe('prepareSaleLineValues (_sale_prepare_sale_line_values, :39-58)', () => {
  test('builds the sale.line create values with zero discount', () => {
    const values = prepareSaleLineValues({
      orderId: 5n,
      name: 'WH/OUT/0001',
      sequence: 100,
      priceUnit: 100.0,
      taxIds: [3n, 4n],
      productId: 21n,
      productUomQty: 3,
      qtyDelivered: 3,
    });
    expect(values).toEqual({
      order_id: 5n,
      name: 'WH/OUT/0001',
      sequence: 100,
      price_unit: 100.0,
      tax_ids: [3n, 4n],
      discount: 0.0,
      product_id: 21n,
      product_uom_qty: 3,
      qty_delivered: 3,
    });
  });

  test('copies tax ids so a caller cannot mutate the input', () => {
    const taxIds = [3n];
    const values = prepareSaleLineValues({
      orderId: 5n,
      name: 'WH/OUT/0001',
      sequence: 100,
      priceUnit: 100,
      taxIds,
      productId: 21n,
      productUomQty: 3,
      qtyDelivered: 3,
    });
    expect(values.tax_ids).not.toBe(taxIds);
  });
});

describe('project propagation on stock.move values (:60-77)', () => {
  test('_get_new_picking_values fills only an unset project_id', () => {
    expect(applyProjectToNewPickingValues({ origin: 'SO001' }, 7n)).toEqual({
      origin: 'SO001',
      project_id: 7n,
    });
    expect(applyProjectToNewPickingValues({ project_id: 8n }, 7n)).toEqual({ project_id: 8n });
    expect(applyProjectToNewPickingValues({ origin: 'SO001' }, false)).toEqual({ origin: 'SO001' });
  });

  test('_assign_picking_values sets project_id, false when empty', () => {
    expect(applyProjectToAssignPickingValues({ origin: 'SO001' }, 7n)).toEqual({
      origin: 'SO001',
      project_id: 7n,
    });
    expect(applyProjectToAssignPickingValues({ origin: 'SO001' }, false)).toEqual({
      origin: 'SO001',
      project_id: false,
    });
  });

  test('_prepare_procurement_values adds project_id only when set', () => {
    expect(applyProjectToProcurementValues({ date_planned: '2026-01-01' }, 7n)).toEqual({
      date_planned: '2026-01-01',
      project_id: 7n,
    });
    expect(applyProjectToProcurementValues({ date_planned: '2026-01-01' }, false)).toEqual({
      date_planned: '2026-01-01',
    });
  });
});
