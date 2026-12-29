import { describe, expect, test } from 'bun:test';

import {
  buildShipmentMessage,
  buildTrackingLinksMessage,
  collectRelatedPickingIds,
  planCancelledShipments,
  planOpenTrackingUrl,
  planTrackingRefWrites,
  shouldZeroExactPrice,
} from '../index';
import type { MoveGraphNode } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/stock_picking.py
// (pinned 67611077d3ee), lines cited per describe. The tracking graph case
// mirrors test_multistep_delivery_tracking (OUT -> PACK -> SHIP).

const move = (
  moveId: bigint,
  pickingId: bigint,
  moveOrigIds: bigint[] = [],
  moveDestIds: bigint[] = [],
): MoveGraphNode => ({ moveId, pickingId, moveOrigIds, moveDestIds });

describe('collectRelatedPickingIds (send_to_shipper, :164-171)', () => {
  // pick (picking 1) -> pack (picking 2) -> ship (picking 3)
  const moves = [move(1n, 1n, [], [2n]), move(2n, 2n, [1n], [3n]), move(3n, 3n, [2n], [])];

  test('every upstream and downstream picking is collected with self first', () => {
    // test_multistep_delivery_tracking: the tracking ref lands on all pickings
    expect(
      collectRelatedPickingIds({
        selfPickingId: 2n,
        carrierTrackingRef: null,
        trackingNumber: '666',
        moveIds: [2n],
        moves,
      }),
    ).toEqual([2n, 1n, 3n]);
  });

  test('the picking itself is skipped when it already carries the number', () => {
    // :164 related_pickings = ... if tracking_number in carrier_tracking_ref else self
    expect(
      collectRelatedPickingIds({
        selfPickingId: 2n,
        carrierTrackingRef: '666,777',
        trackingNumber: '666',
        moveIds: [2n],
        moves,
      }),
    ).toEqual([1n, 3n]);
  });

  test('a move cycle terminates', () => {
    expect(
      collectRelatedPickingIds({
        selfPickingId: 1n,
        carrierTrackingRef: null,
        trackingNumber: '1',
        moveIds: [1n],
        moves: [move(1n, 1n, [2n], []), move(2n, 2n, [1n], [])],
      }),
    ).toEqual([1n, 2n]);
  });
});

describe('planTrackingRefWrites (send_to_shipper, :172-176)', () => {
  test('empty references are set and existing ones appended', () => {
    expect(
      planTrackingRefWrites(
        [
          { pickingId: 1n, trackingRef: null },
          { pickingId: 2n, trackingRef: 'AAA' },
        ],
        '666',
      ),
    ).toEqual({
      setRefPickingIds: [1n],
      appendedRefs: [{ pickingId: 2n, trackingRef: 'AAA,666' }],
    });
  });
});

describe('shouldZeroExactPrice (send_to_shipper, :159-163)', () => {
  const input = {
    freeOver: true,
    hasSaleOrder: true,
    convertedAmountWithoutDelivery: 100,
    carrierAmount: 100,
  };

  test('the price is zeroed when the converted amount reaches the threshold', () => {
    expect(shouldZeroExactPrice(input)).toBe(true);
    expect(shouldZeroExactPrice({ ...input, convertedAmountWithoutDelivery: 99 })).toBe(false);
  });

  test('without free-over or a sale order nothing changes', () => {
    expect(shouldZeroExactPrice({ ...input, freeOver: false })).toBe(false);
    expect(shouldZeroExactPrice({ ...input, hasSaleOrder: false })).toBe(false);
  });
});

describe('buildShipmentMessage (send_to_shipper, :178-188)', () => {
  test('the two translated texts are joined by a line break', () => {
    expect(buildShipmentMessage('Shipment sent', 'Cost: 40')).toBe('Shipment sent<br/>Cost: 40');
  });
});

describe('planOpenTrackingUrl (open_website_url, :218-241)', () => {
  test('no tracking url is an error', () => {
    // :220-221 raise UserError
    expect(planOpenTrackingUrl(null)).toEqual({ kind: 'error', code: 'noTrackingUrl' });
  });

  test('a plain url redirects to it', () => {
    // :224-241 client_action act_url
    expect(planOpenTrackingUrl('https://track/1')).toEqual({
      kind: 'redirect',
      url: 'https://track/1',
    });
  });

  test('a JSON list of name/url pairs opens the trackers action', () => {
    // :226-236 json trackers + act_delivery_trackers_url
    expect(planOpenTrackingUrl('[["DHL", "https://dhl"], ["UPS", "https://ups"]]')).toEqual({
      kind: 'trackers',
      trackers: [
        { name: 'DHL', url: 'https://dhl' },
        { name: 'UPS', url: 'https://ups' },
      ],
      actionXmlId: 'stock_delivery.act_delivery_trackers_url',
    });
  });

  test('JSON that is not a list of pairs redirects instead of failing', () => {
    // Odoo's else branch iterates any parsed JSON; the port only accepts pairs.
    expect(planOpenTrackingUrl('{"DHL": "https://dhl"}')).toEqual({
      kind: 'redirect',
      url: '{"DHL": "https://dhl"}',
    });
  });
});

describe('buildTrackingLinksMessage (open_website_url, :234-236)', () => {
  test('the header is followed by one anchor per tracker', () => {
    expect(
      buildTrackingLinksMessage(
        'Tracking links for shipment:',
        [
          { name: 'DHL', url: 'https://dhl' },
          { name: 'UPS', url: 'https://ups' },
        ],
        (tracker) => `<a href="${tracker.url}">${tracker.name}</a><br/>`,
      ),
    ).toBe(
      'Tracking links for shipment:<br/><a href="https://dhl">DHL</a><br/><a href="https://ups">UPS</a><br/>',
    );
  });
});

describe('planCancelledShipments (cancel_shipment, :243-248)', () => {
  test('each picking clears its tracking reference', () => {
    // :244-248 cancel, post, carrier_tracking_ref = False
    expect(
      planCancelledShipments([
        { pickingId: 1n, trackingRef: '666' },
        { pickingId: 2n, trackingRef: null },
      ]),
    ).toEqual([
      { pickingId: 1n, trackingRef: '666', clearTrackingRef: true },
      { pickingId: 2n, trackingRef: null, clearTrackingRef: true },
    ]);
  });
});
