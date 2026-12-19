// Odoo 20 sources:
//   odoo-old/addons/delivery/wizard/choose_delivery_carrier.py
//   odoo-old/addons/delivery/wizard/delivery_note.py
//   odoo-old/addons/delivery/wizard/delivery_note_line.py
import { describe, expect, test } from 'bun:test';

import {
  computeAvailableCarrierIds,
  computeCarrierDeliveryRate,
  computeInvoicingMessage,
  computeNoteLineProductUomQty,
  computeRemainingQtyToShip,
  computeShowDeliveryRatesButton,
  computeTrackingUrl,
  getReportLang,
  getWizardCarrierRate,
  handleDeliveryVals,
  planButtonConfirm,
  planDeliveryNoteConfirm,
  planOnchangeOrderId,
  planOnchangeTotalWeight,
  planUpdatePrice,
  retrieveDeliveryRate,
  setDeliveryVals,
} from '../index';

describe('choose.delivery.carrier computes (choose_delivery_carrier.py:74-102)', () => {
  test('the delivery rates button shows with more than one carrier', () => {
    expect(computeShowDeliveryRatesButton(2)).toBe(true);
    expect(computeShowDeliveryRatesButton(1)).toBe(false);
    expect(computeShowDeliveryRatesButton(0)).toBe(false);
  });

  test('the invoicing message is empty in the base addon', () => {
    expect(computeInvoicingMessage()).toBe('');
  });

  test('available carriers: the matched ones with a partner, otherwise the company ones', () => {
    expect(
      computeAvailableCarrierIds({
        partnerPresent: true,
        companyCarrierIds: [1n, 2n],
        availableCarrierIds: [2n],
      }),
    ).toEqual([2n]);
    expect(
      computeAvailableCarrierIds({
        partnerPresent: false,
        companyCarrierIds: [1n, 2n],
        availableCarrierIds: [2n],
      }),
    ).toEqual([1n, 2n]);
  });

  test('_set_delivery_vals only assigns when display_price is present', () => {
    const current = { deliveryMessage: 'old', deliveryPrice: 1, displayPrice: 2 };
    expect(
      setDeliveryVals(current, { delivery_message: 'new', delivery_price: 3, display_price: 4 }),
    ).toEqual({
      deliveryMessage: 'new',
      deliveryPrice: 3,
      displayPrice: 4,
    });
    expect(setDeliveryVals(current, { error_message: 'boom' })).toBe(current);
  });

  test('_handle_delivery_vals raises the error message', () => {
    expect(() => handleDeliveryVals({}, { error_message: 'boom' })).toThrow('boom');
    expect(
      handleDeliveryVals({}, { display_price: 4, delivery_price: 3, delivery_message: false }),
    ).toEqual({
      deliveryMessage: false,
      deliveryPrice: 3,
      displayPrice: 4,
    });
  });
});

describe('rates (choose_delivery_carrier.py:123-163)', () => {
  test('a successful rate maps the warning and the prices', () => {
    expect(
      computeCarrierDeliveryRate(() => ({
        success: true,
        price: 10,
        carrier_price: 12,
        warning_message: 'careful',
      })),
    ).toEqual({
      delivery_message: 'careful',
      delivery_price: 10,
      display_price: 12,
      no_rate: false,
    });
    expect(
      computeCarrierDeliveryRate(() => ({ success: true, price: 10, carrier_price: 12 })),
    ).toEqual({ delivery_message: false, delivery_price: 10, display_price: 12, no_rate: false });
  });

  test('a failed rate keeps its error message', () => {
    expect(
      computeCarrierDeliveryRate(() => ({ success: false, price: 0, error_message: 'nope' })),
    ).toEqual({ error_message: 'nope' });
  });

  test('a raised error becomes an error message', () => {
    expect(
      computeCarrierDeliveryRate(() => {
        throw new Error('kaboom');
      }),
    ).toEqual({ error_message: 'kaboom' });
  });

  test('_retrieve_delivery_rate prefers stored prices, else rates the carrier', () => {
    expect(
      retrieveDeliveryRate({
        carrierPrices: { '2': { display_price: 4, delivery_price: 3, delivery_message: 'm' } },
        carrierId: 2n,
        getRate: () => ({ display_price: 99 }),
      }),
    ).toEqual({ deliveryMessage: 'm', deliveryPrice: 3, displayPrice: 4 });
    expect(retrieveDeliveryRate({ carrierId: 2n, getRate: () => ({ display_price: 9 }) })).toEqual({
      deliveryMessage: undefined,
      deliveryPrice: undefined,
      displayPrice: 9,
    });
    expect(() =>
      retrieveDeliveryRate({
        carrierPrices: { '2': { error_message: 'stored error' } },
        carrierId: 2n,
        getRate: () => ({}),
      }),
    ).toThrow('stored error');
  });

  test('get_wizard_carrier_rate uses the same mapping', () => {
    expect(
      getWizardCarrierRate(() => ({ success: true, price: 1, carrier_price: 1 })).display_price,
    ).toBe(1);
  });
});

describe('onchanges and actions (choose_delivery_carrier.py:45-121)', () => {
  test('_onchange_order_id skips fixed, rule-based, absent carriers and unset deliveries', () => {
    const base = {
      carrierId: 1n,
      carrierName: 'C',
      deliverySet: true,
      current: {},
      getRate: () => ({ display_price: 1 }),
    };
    expect(planOnchangeOrderId({ ...base, deliveryType: 'fixed' })).toBeNull();
    expect(planOnchangeOrderId({ ...base, deliveryType: 'base_on_rule' })).toBeNull();
    expect(planOnchangeOrderId({ ...base, deliveryType: 'dhl', deliverySet: false })).toBeNull();
    expect(planOnchangeOrderId({ ...base, deliveryType: 'dhl', carrierId: null })).toBeNull();
  });

  test('_onchange_order_id sets the values and returns an error notification', () => {
    const result = planOnchangeOrderId({
      carrierId: 1n,
      carrierName: 'DHL',
      deliverySet: true,
      deliveryType: 'dhl',
      current: {},
      getRate: () => ({ error_message: 'no rate' }),
    });
    expect(result?.vals).toEqual({});
    expect(result?.warning).toEqual({
      title: 'DHL Error',
      message: 'no rate',
      type: 'notification',
    });
    expect(
      planOnchangeOrderId({
        carrierId: 1n,
        carrierName: 'DHL',
        deliverySet: true,
        deliveryType: 'dhl',
        current: {},
        getRate: () => ({ display_price: 2, delivery_price: 1, delivery_message: false }),
      }),
    ).toEqual({
      vals: { deliveryMessage: false, deliveryPrice: 1, displayPrice: 2 },
      warning: null,
    });
  });

  test('update_price reopens the wizard with the rate as context', () => {
    const plan = planUpdatePrice({
      wizardId: 7n,
      current: {},
      deliveryVals: { display_price: 2, delivery_price: 1, delivery_message: false },
    });
    expect(plan.action.res_id).toBe(7n);
    expect(plan.action.context).toEqual({
      display_price: 2,
      delivery_price: 1,
      delivery_message: false,
    });
    expect(plan.vals).toEqual({ deliveryMessage: false, deliveryPrice: 1, displayPrice: 2 });
  });

  test('_onchange_total_weight clears the dumped prices and rates again', () => {
    expect(
      planOnchangeTotalWeight({ carrierId: 1n, getRate: () => ({ display_price: 2 }) }),
    ).toEqual({
      carrierPrices: null,
      carrierPricesDumped: null,
      vals: { deliveryMessage: undefined, deliveryPrice: undefined, displayPrice: 2 },
    });
    expect(
      planOnchangeTotalWeight({ carrierId: null, getRate: () => ({ display_price: 2 }) }),
    ).toEqual({
      carrierPrices: null,
      carrierPricesDumped: null,
      vals: {},
    });
  });

  test('button_confirm plans the delivery line and the order write', () => {
    expect(planButtonConfirm({ carrierId: 2n, deliveryPrice: 5, deliveryMessage: 'm' })).toEqual({
      setDeliveryLine: { carrierId: 2n, amount: 5 },
      write: { recompute_delivery_price: false, delivery_message: 'm' },
    });
  });
});

describe('delivery note wizards (delivery_note.py, delivery_note_line.py)', () => {
  test('_compute_tracking_url replaces every placeholder', () => {
    expect(
      computeTrackingUrl({
        trackingUrl: 'https://x/<shipmenttrackingnumber>?ref=<shipmenttrackingnumber>',
        trackingRef: 'ABC',
      }),
    ).toBe('https://x/ABC?ref=ABC');
    // Odoo only checks that both values are set, not that the placeholder occurs.
    expect(computeTrackingUrl({ trackingUrl: 'https://x', trackingRef: 'ABC' })).toBe('https://x');
    expect(computeTrackingUrl({ trackingUrl: 'https://x/<shipmenttrackingnumber>' })).toBeNull();
  });

  test('line quantities', () => {
    expect(computeNoteLineProductUomQty({ productUomQty: 5, qtyDelivered: 2 })).toBe(3);
    expect(
      computeRemainingQtyToShip({ solProductUomQty: 5, productUomQty: 2, solQtyDelivered: 1 }),
    ).toBe(2);
  });

  test('action_confirm keeps truthy quantities, including negative ones', () => {
    expect(
      planDeliveryNoteConfirm([
        { id: 1n, productUomQty: 2 },
        { id: 2n, productUomQty: 0 },
        { id: 3n, productUomQty: -1 },
      ]),
    ).toEqual({ lineIds: [1n, 3n], hasLinesToShip: true });
    expect(planDeliveryNoteConfirm([{ id: 1n, productUomQty: 0 }])).toEqual({
      lineIds: [],
      hasLinesToShip: false,
    });
  });

  test('_get_report_lang falls back to the environment language', () => {
    expect(getReportLang('fr_FR', 'en_US')).toBe('fr_FR');
    expect(getReportLang(false, 'en_US')).toBe('en_US');
  });
});
