import { describe, expect, test } from 'bun:test';

import {
  buildFixedShippingResults,
  computeCommodityFromLine,
  computeCommodityQuantity,
  computeCommodityUnitPrice,
  computeFixedTrackingLink,
  computeProductCost,
  getDeliveryDocPrefix,
  getDeliveryLabelPrefix,
  getReturnLabelPrefix,
  planBaseOnRuleShipping,
  resolveCarrierMethod,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/delivery_carrier.py
// (pinned 67611077d3ee), lines cited per describe.

describe('commodity helpers (_get_commodities_from_order, :207-222; _get_commodities_from_stock_move_lines, :224-239)', () => {
  test('the quantity is rounded and at least one', () => {
    // :214 max(1, float_round(unit_quantity, precision_digits=0))
    expect(computeCommodityQuantity(0.4)).toBe(1);
    expect(computeCommodityQuantity(0)).toBe(1);
    expect(computeCommodityQuantity(2.4)).toBe(2);
    expect(computeCommodityQuantity(2.5)).toBe(3);
  });

  test('the unit price is the sale price over the rounded quantity', () => {
    // :237 unit_price = sum(sale_price) / rounded_qty
    expect(computeCommodityUnitPrice(10, 4)).toBe(2.5);
  });

  test('a line keeps its rounded and unrounded quantities', () => {
    const built = computeCommodityFromLine({
      productId: 4n,
      unitQuantity: 1.6,
      monetaryValue: 9,
      countryOfOrigin: 'US',
    });
    expect(built.qty).toBe(2);
    expect(built.realQty).toBe(1.6);
    expect(built.countryOfOrigin).toBe('US');
  });
});

describe('computeProductCost (_product_price_to_company_currency, :241-242)', () => {
  test('the product-currency amount is quantity times standard price', () => {
    expect(computeProductCost(2, 7.5)).toBe(15);
  });
});

describe('label prefixes (:64-71)', () => {
  test('each prefix carries the delivery type', () => {
    expect(getReturnLabelPrefix('fixed')).toBe('LabelReturn-fixed');
    expect(getDeliveryLabelPrefix('ups')).toBe('LabelShipping-ups');
    expect(getDeliveryDocPrefix('ups')).toBe('ShippingDoc-ups');
  });
});

describe('resolveCarrierMethod (dispatch of :35-52, :73-83, :85-92, :94-106)', () => {
  test('the provider method is returned when the model has it', () => {
    expect(resolveCarrierMethod('fixed', 'send_shipping', ['fixed_send_shipping'])).toBe(
      'fixed_send_shipping',
    );
  });

  test('an absent provider method is null, the Odoo else branch', () => {
    expect(resolveCarrierMethod('ups', 'send_shipping', ['fixed_send_shipping'])).toBeNull();
  });
});

describe('computeFixedTrackingLink (fixed_get_tracking_link, :255-258)', () => {
  test('the shipment number placeholder is replaced everywhere', () => {
    // :256-257 tracking_url.replace("<shipmenttrackingnumber>", ref)
    expect(
      computeFixedTrackingLink(
        'https://carrier/<shipmenttrackingnumber>?id=<shipmenttrackingnumber>',
        'ABC',
      ),
    ).toBe('https://carrier/ABC?id=ABC');
  });

  test('without a URL or a reference it is unset', () => {
    // :258 return False
    expect(computeFixedTrackingLink(null, 'ABC')).toBeNull();
    expect(computeFixedTrackingLink('https://carrier', null)).toBeNull();
  });
});

describe('buildFixedShippingResults (fixed_send_shipping, :248-253)', () => {
  test('one result per picking with the fixed price and no tracking', () => {
    // :251-253 {'exact_price': fixed_price, 'tracking_number': False}
    expect(buildFixedShippingResults([10, 25])).toEqual([
      { exactPrice: 10, trackingNumber: null },
      { exactPrice: 25, trackingNumber: null },
    ]);
  });
});

describe('planBaseOnRuleShipping (base_on_rule_send_shipping, :267-275)', () => {
  test('no matching rule is an error', () => {
    // :271-272 raise ValidationError
    expect(
      planBaseOnRuleShipping({ hasMatchingCarrier: false, hasSaleOrder: true, availablePrice: 5 }),
    ).toEqual({ kind: 'error', code: 'noMatchingRule' });
  });

  test('the sale order price is used, zero without a sale order', () => {
    // :273-274 _get_price_available(sale_id) if sale_id else 0.0
    expect(
      planBaseOnRuleShipping({ hasMatchingCarrier: true, hasSaleOrder: true, availablePrice: 5 }),
    ).toEqual({ kind: 'result', exactPrice: 5, trackingNumber: null });
    expect(
      planBaseOnRuleShipping({ hasMatchingCarrier: true, hasSaleOrder: false, availablePrice: 5 }),
    ).toEqual({ kind: 'result', exactPrice: 0, trackingNumber: null });
  });
});
