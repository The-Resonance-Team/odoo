import { describe, expect, test } from 'bun:test';

import {
  buildCarrierExceptionNote,
  classifyCarrierException,
  computeEstimatedWeight,
  computeIsReturnPicking,
  computePickingWeight,
  parseMultipleCarrierTracking,
  planCarrierPropagation,
  planConfirmationEmailCarrierStep,
  planPayOnDeliveryHook,
  selectPendingPaymentOrderIds,
  selectPendingPaymentPickings,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/stock_picking.py
// (pinned 67611077d3ee), lines cited per describe. Scenarios mirror the Odoo
// tests (test_pay_on_delivery.py, test_carrier_propagation.py,
// test_delivery_cost.py) where they assert pure behavior.

describe('computePickingWeight (_cal_weight, :72-75)', () => {
  test('cancelled moves are excluded', () => {
    expect(
      computePickingWeight([
        { weight: 2, state: 'done' },
        { weight: 3, state: 'assigned' },
        { weight: 5, state: 'cancel' },
      ]),
    ).toBe(5);
  });
});

describe('computeEstimatedWeight (_get_estimated_weight, :250-255)', () => {
  test('it sums product quantity times product weight', () => {
    expect(
      computeEstimatedWeight([
        { productQty: 2, productWeight: 1.5 },
        { productQty: 1, productWeight: 2 },
      ]),
    ).toBe(5);
  });
});

describe('computeIsReturnPicking (_compute_return_picking, :50-56)', () => {
  test('a returned move ending internally is a return', () => {
    expect(
      computeIsReturnPicking({
        carrierCanGenerateReturn: true,
        moves: [{ hasOriginReturnedMove: true, locationDestUsage: 'internal' }],
      }),
    ).toBe(true);
  });

  test('a carrier that cannot generate returns never marks one', () => {
    // :53-55 else False
    expect(
      computeIsReturnPicking({
        carrierCanGenerateReturn: false,
        moves: [{ hasOriginReturnedMove: true, locationDestUsage: 'internal' }],
      }),
    ).toBe(false);
  });

  test('an outgoing move to a customer is not a return', () => {
    // test_outgoing_picking_return_status: destination usage must be internal
    expect(
      computeIsReturnPicking({
        carrierCanGenerateReturn: true,
        moves: [{ hasOriginReturnedMove: true, locationDestUsage: 'customer' }],
      }),
    ).toBe(false);
  });
});

describe('parseMultipleCarrierTracking (get_multiple_carrier_tracking, :65-70)', () => {
  test('a JSON tracking url is parsed', () => {
    expect(parseMultipleCarrierTracking('[["DHL", "https://dhl"]]')).toEqual([
      ['DHL', 'https://dhl'],
    ]);
  });

  test('an invalid or missing url is unset', () => {
    // :68-70 except (ValueError, TypeError): return False
    expect(parseMultipleCarrierTracking('not json')).toBeNull();
    expect(parseMultipleCarrierTracking(null)).toBeNull();
  });
});

describe('pending payment selection (_filtered_pending_payment_on_delivery, :93-100)', () => {
  const picking = (overrides = {}) => ({
    pickingId: 1n,
    locationDestUsage: 'customer',
    hasPendingPayOnDeliveryTransaction: true,
    amountUnpaid: 40,
    saleOrderId: 10n,
    ...overrides,
  });

  test('a customer picking with a pending COD transaction and amount due is selected', () => {
    expect(selectPendingPaymentPickings([picking()]).map((p) => p.pickingId)).toEqual([1n]);
    expect(selectPendingPaymentOrderIds([picking()])).toEqual([10n]);
  });

  test('non-customer, settled or fully paid pickings are excluded', () => {
    // test_multiple_orders_exclude_non_pay_on_delivery: orders without COD are excluded
    expect(
      selectPendingPaymentPickings([
        picking({ pickingId: 1n, locationDestUsage: 'internal' }),
        picking({ pickingId: 2n, hasPendingPayOnDeliveryTransaction: false }),
        picking({ pickingId: 3n, amountUnpaid: 0 }),
      ]),
    ).toEqual([]);
  });

  test('several pickings of one order yield the order once', () => {
    expect(
      selectPendingPaymentOrderIds([
        picking({ pickingId: 1n }),
        picking({ pickingId: 2n }),
        picking({ pickingId: 3n, saleOrderId: 11n }),
      ]),
    ).toEqual([10n, 11n]);
  });
});

describe('planPayOnDeliveryHook (_pre_action_done_hook, :77-91)', () => {
  test('a True super result with pending payments opens the wizard', () => {
    // test_show_wizard_of_outstanding_payment_on_delivery
    expect(
      planPayOnDeliveryHook({ superIsTrue: true, skipNotice: false, pendingPickingIds: [4n] }),
    ).toEqual({ openWizard: true, pickingIds: [4n] });
  });

  test('the skip context or no pending payment closes it', () => {
    // test_full_prepayment_skips_wizard / test_skip_wizard_without_pay_on_delivery
    expect(
      planPayOnDeliveryHook({ superIsTrue: true, skipNotice: true, pendingPickingIds: [4n] }),
    ).toEqual({ openWizard: false, pickingIds: [] });
    expect(
      planPayOnDeliveryHook({ superIsTrue: true, skipNotice: false, pendingPickingIds: [] }),
    ).toEqual({ openWizard: false, pickingIds: [] });
  });

  test('a non-True super result is left alone', () => {
    // :84 res is True
    expect(
      planPayOnDeliveryHook({ superIsTrue: false, skipNotice: false, pendingPickingIds: [4n] }),
    ).toEqual({ openWizard: false, pickingIds: [] });
  });
});

describe('planCarrierPropagation (button_validate, :102-116)', () => {
  test('the carrier and tracking ref go to carrierless next transfers with a propagating rule', () => {
    // test_carrier_tracking_ref_propagation
    expect(
      planCarrierPropagation({
        hasCarrier: true,
        carrierId: 3n,
        carrierTrackingRef: '123',
        nextTransfers: [
          { pickingId: 11n, hasCarrier: false, propagateCarrier: true },
          { pickingId: 12n, hasCarrier: true, propagateCarrier: true },
          { pickingId: 13n, hasCarrier: false, propagateCarrier: false },
        ],
      }),
    ).toEqual({
      pickingIds: [11n],
      values: { carrier_id: 3n, carrier_tracking_ref: '123' },
    });
  });

  test('a picking without carrier does nothing', () => {
    expect(
      planCarrierPropagation({
        hasCarrier: false,
        carrierId: 3n,
        carrierTrackingRef: null,
        nextTransfers: [],
      }),
    ).toBeNull();
  });
});

describe('buildCarrierExceptionNote (_carrier_exception_note, :118-123)', () => {
  test('the note links the picking and quotes the exception', () => {
    // test_carrier_picking_batch_validation: the invalid picking gets an activity
    const note = buildCarrierExceptionNote({
      line1: 'Exception occurred',
      line2: 'Manual actions might be needed.',
      line3: 'Exception:',
      pickingId: 7n,
      pickingName: 'WH/OUT/1',
      exception: 'parcel not returned',
    });
    expect(note).toContain('data-oe-id="7"');
    expect(note).toContain('WH/OUT/1');
    expect(note).toContain('parcel not returned');
  });
});

describe('planConfirmationEmailCarrierStep (_send_confirmation_email, :125-153)', () => {
  const picking = (overrides = {}) => ({
    pickingId: 1n,
    hasCarrier: true,
    integrationLevel: 'rate_and_ship',
    pickingTypeCode: 'outgoing',
    hasTrackingRef: false,
    printsLabel: true,
    userId: 9n,
    ...overrides,
  });

  test('a rate-and-ship outgoing label picking without tracking is sent', () => {
    // :134-135
    expect(planConfirmationEmailCarrierStep(picking())).toEqual({
      sendToShipper: true,
      markProcessed: true,
    });
  });

  test('incoming, tracked, non-printing or non-shipping pickings are not sent', () => {
    expect(
      planConfirmationEmailCarrierStep(picking({ pickingTypeCode: 'incoming' })).sendToShipper,
    ).toBe(false);
    expect(planConfirmationEmailCarrierStep(picking({ hasTrackingRef: true })).sendToShipper).toBe(
      false,
    );
    expect(planConfirmationEmailCarrierStep(picking({ printsLabel: false })).sendToShipper).toBe(
      false,
    );
    expect(
      planConfirmationEmailCarrierStep(picking({ integrationLevel: 'rating' })).sendToShipper,
    ).toBe(false);
  });

  test('a picking without carrier is not marked processed', () => {
    // :136-137 if pick.carrier_id: processed_carrier_picking = True
    expect(planConfirmationEmailCarrierStep(picking({ hasCarrier: false }))).toEqual({
      sendToShipper: false,
      markProcessed: false,
    });
  });
});

describe('classifyCarrierException (_send_confirmation_email, :143-152)', () => {
  test('before any carrier picking is processed the error is raised', () => {
    expect(classifyCarrierException(false)).toEqual({ kind: 'raise' });
  });

  test('afterwards it becomes a notification and a warning activity', () => {
    // test_carrier_picking_batch_validation: both pickings stay done, an activity is created
    expect(classifyCarrierException(true)).toEqual({
      kind: 'warn',
      messageType: 'notification',
      activityTypeXmlId: 'mail.mail_activity_data_warning',
      scheduleToday: true,
    });
  });
});
