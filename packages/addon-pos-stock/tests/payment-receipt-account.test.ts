import { describe, expect, test } from 'bun:test';

import {
  attachLotNames,
  buildInvoicedLotValues,
  buildStockLotDomain,
  computeCogsValue,
  computeReceiptExtraData,
  isShippingAddressComplete,
  optionalButtonValues,
  selectAmlsForNameCompute,
  shouldAskForPartner,
  shouldShowTipOrder,
  validateShippingOrder,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_stock/
// {static/src/app/screens/payment_screen/payment_screen.js,
//  static/src/app/utils/{order_payment_validation,generate_printer_data}.js,
//  models/{account_move,account_move_line}.py} (pinned 67611077d3ee).

describe('payment screen ship later (payment_screen.js:17-23)', () => {
  test('the tip order and optional button follow the ship-later setting', () => {
    expect(shouldShowTipOrder(false, true)).toBe(true);
    expect(shouldShowTipOrder(true, false)).toBe(true);
    expect(shouldShowTipOrder(false, false)).toBe(false);
    expect(optionalButtonValues(false, true)).toBe(true);
    expect(optionalButtonValues(false, false)).toBe(false);
  });
});

describe('order payment validation (order_payment_validation.js:7-28)', () => {
  const partner = { name: 'Shop', street: '1 Main', city: 'Town', countryId: 5 };

  test('a shipping customer needs name, street, city and country', () => {
    expect(isShippingAddressComplete(partner)).toBe(true);
    expect(isShippingAddressComplete({ ...partner, countryId: null })).toBe(false);
    expect(isShippingAddressComplete({ ...partner, street: '' })).toBe(false);
  });

  test('a valid shipping order with an incomplete address is refused', () => {
    expect(
      validateShippingOrder({
        isOrderValid: true,
        shippingDate: '2026-12-17',
        partner: { ...partner, city: '' },
      }),
    ).toEqual({
      valid: false,
      error: { code: 'incorrect-address' },
    });
  });

  test('no shipping date or a complete address keeps the base validity', () => {
    expect(
      validateShippingOrder({
        isOrderValid: true,
        shippingDate: null,
        partner: { ...partner, city: '' },
      }),
    ).toEqual({ valid: true, error: null });
    expect(
      validateShippingOrder({ isOrderValid: true, shippingDate: '2026-12-17', partner }),
    ).toEqual({ valid: true, error: null });
    expect(
      validateShippingOrder({ isOrderValid: false, shippingDate: '2026-12-17', partner }),
    ).toEqual({ valid: false, error: null });
  });

  test('a shipping order always asks for a partner', () => {
    expect(shouldAskForPartner({ base: true, shippingDate: null, hasPartner: true })).toBe(true);
    expect(
      shouldAskForPartner({ base: false, shippingDate: '2026-12-17', hasPartner: false }),
    ).toBe(true);
    expect(shouldAskForPartner({ base: false, shippingDate: '2026-12-17', hasPartner: true })).toBe(
      false,
    );
    expect(shouldAskForPartner({ base: false, shippingDate: null, hasPartner: false })).toBe(false);
  });
});

describe('printer data (generate_printer_data.js:8-20)', () => {
  test('each formatted line gets its order line pack lots', () => {
    expect(attachLotNames([{ name: 'L1' }, { name: 'L2' }], [{ packLotLines: ['Lot A'] }])).toEqual(
      [
        { name: 'L1', lot_names: ['Lot A'] },
        { name: 'L2', lot_names: [] },
      ],
    );
  });

  test('the extra data carries the formatted shipping date', () => {
    expect(computeReceiptExtraData({ total: 3 }, '2026-12-17')).toEqual({
      total: 3,
      formated_shipping_date: '2026-12-17',
    });
  });
});

describe('account.move lot lookup (account_move.py:32-45)', () => {
  test('the domain matches the company or no company, the product and the name', () => {
    expect(buildStockLotDomain({ companyId: 3, productId: 5, lotName: 'L1' })).toEqual([
      '|',
      ['company_id', '=', false],
      ['company_id', '=', 3],
      ['product_id', '=', 5],
      ['name', '=', 'L1'],
    ]);
  });
});

describe('_get_invoiced_lot_values (account_move.py:7-30)', () => {
  const line = { qty: 3, productUomName: 'Unit' };
  const lot = { id: 4, productName: 'Chair', productTracking: 'lot', lotName: 'L1' };

  test('a lot-tracked product takes the line quantity, a serial one unit', () => {
    expect(buildInvoicedLotValues({ line, lot, stockLot: null, extraValues: {} }).quantity).toBe(3);
    expect(
      buildInvoicedLotValues({
        line,
        lot: { ...lot, productTracking: 'serial' },
        stockLot: null,
        extraValues: {},
      }).quantity,
    ).toBe(1);
  });

  test('the stock lot id and its extra values are added only when it exists', () => {
    expect(
      buildInvoicedLotValues({ line, lot, stockLot: null, extraValues: { extra: 1 } }),
    ).toEqual({
      product_name: 'Chair',
      quantity: 3,
      uom_name: 'Unit',
      lot_name: 'L1',
      pos_lot_id: 4,
      lot_id: false,
    });
    expect(
      buildInvoicedLotValues({ line, lot, stockLot: { id: 9 }, extraValues: { extra: 1 } }),
    ).toEqual({
      product_name: 'Chair',
      quantity: 3,
      uom_name: 'Unit',
      lot_name: 'L1',
      pos_lot_id: 4,
      lot_id: 9,
      extra: 1,
    });
  });
});

describe('account.move.line helpers (account_move_line.py:7-22)', () => {
  test('_get_cogs_value keeps the price without product and takes the PoS price with one', () => {
    expect(
      computeCogsValue({
        hasProduct: false,
        basePriceUnit: 5,
        hasPosOrder: true,
        posAngloSaxonPriceUnit: 7,
      }),
    ).toBe(5);
    expect(
      computeCogsValue({
        hasProduct: true,
        basePriceUnit: 5,
        hasPosOrder: true,
        posAngloSaxonPriceUnit: 7,
      }),
    ).toBe(7);
    expect(
      computeCogsValue({
        hasProduct: true,
        basePriceUnit: 5,
        hasPosOrder: false,
        posAngloSaxonPriceUnit: 7,
      }),
    ).toBe(5);
  });

  test('_compute_name skips lines whose move belongs to a PoS session', () => {
    expect(
      selectAmlsForNameCompute([
        { id: 1, moveHasPosSession: true },
        { id: 2, moveHasPosSession: false },
      ]),
    ).toEqual([{ id: 2, moveHasPosSession: false }]);
  });
});
