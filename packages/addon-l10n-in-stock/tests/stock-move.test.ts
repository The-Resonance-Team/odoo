import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import { computeL10nInPriceUnit, l10nInProductTaxDetails } from '@odoo/addon-l10n-in-stock';

// Ported from odoo-old/addons/l10n_in_stock/models/stock_move.py:9-23
// (Odoo 20 @ 67611077d3ee). Odoo runs these through the ORM; the rewrite
// passes the same field values. The addon has no tests of its own, so the
// expected values are Odoo's formulas applied to the source fields.

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12 };
const half: UnitOfMeasure = { id: 3n, factor: 0.5 };

describe('computeL10nInPriceUnit (stock_move.py:9-13)', () => {
  test('the same unit keeps the standard price (uom_uom.py:194)', () => {
    expect(computeL10nInPriceUnit({ standardPrice: 8, productUom: unit, moveUom: unit })).toBe(8);
  });

  test('a price in product units is multiplied into dozens (:11-13)', () => {
    // 8 * to.factor 12 / from.factor 1 (uom_uom.py:196-198).
    expect(computeL10nInPriceUnit({ standardPrice: 8, productUom: unit, moveUom: dozen })).toBe(96);
  });

  test('a price in dozens is divided into product units', () => {
    expect(computeL10nInPriceUnit({ standardPrice: 120, productUom: dozen, moveUom: unit })).toBe(
      10,
    );
  });

  test('fractional factors convert without rounding', () => {
    // 5 * 1 / 0.5; _compute_price never rounds.
    expect(computeL10nInPriceUnit({ standardPrice: 5, productUom: half, moveUom: unit })).toBe(10);
    expect(computeL10nInPriceUnit({ standardPrice: 5, productUom: unit, moveUom: half })).toBe(2.5);
  });

  test('a zero standard price stays zero', () => {
    expect(computeL10nInPriceUnit({ standardPrice: 0, productUom: unit, moveUom: dozen })).toBe(0);
  });
});

describe('l10nInProductTaxDetails (stock_move.py:15-23)', () => {
  const supplier = [{ id: 1 }];
  const customer = [{ id: 2 }];

  test('an incoming move takes the supplier taxes (:20-21)', () => {
    expect(
      l10nInProductTaxDetails({
        pickingCode: 'incoming',
        supplierTaxes: supplier,
        taxes: customer,
      }),
    ).toEqual({ isFromOrder: false, taxes: supplier });
  });

  test('an incoming move with no supplier tax falls back to customer taxes (Python or)', () => {
    // `incoming and [] or taxes_id` evaluates to taxes_id: an empty recordset is false.
    expect(
      l10nInProductTaxDetails({ pickingCode: 'incoming', supplierTaxes: [], taxes: customer }),
    ).toEqual({ isFromOrder: false, taxes: customer });
  });

  test('an incoming move with neither tax set returns the empty customer taxes', () => {
    expect(
      l10nInProductTaxDetails({ pickingCode: 'incoming', supplierTaxes: [], taxes: [] }),
    ).toEqual({ isFromOrder: false, taxes: [] });
  });

  test('outgoing, internal and unset picking codes take the customer taxes', () => {
    for (const pickingCode of ['outgoing', 'internal', null]) {
      expect(
        l10nInProductTaxDetails({ pickingCode, supplierTaxes: supplier, taxes: customer }),
      ).toEqual({ isFromOrder: false, taxes: customer });
    }
  });

  test('the selected recordset is returned as-is', () => {
    const details = l10nInProductTaxDetails({
      pickingCode: 'outgoing',
      supplierTaxes: supplier,
      taxes: customer,
    });
    expect(details.taxes).toBe(customer);
  });

  test('is_from_order is false for the base implementation (:18)', () => {
    for (const pickingCode of ['incoming', 'outgoing']) {
      expect(
        l10nInProductTaxDetails({ pickingCode, supplierTaxes: supplier, taxes: customer })
          .isFromOrder,
      ).toBe(false);
    }
  });
});
