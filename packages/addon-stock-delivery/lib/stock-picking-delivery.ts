// Pure ports of the stock_delivery stock.picking carrier flows.
// Source: odoo-old/addons/stock_delivery/models/stock_picking.py (pinned
// 67611077d3ee), lines cited per function.
// Recordset graph reads, the ORM writes, the chatter posts and the window
// actions stay with the caller.

export interface MoveGraphNode {
  readonly moveId: bigint;
  readonly pickingId: bigint | null;
  readonly moveOrigIds: readonly bigint[];
  readonly moveDestIds: readonly bigint[];
}

export interface RelatedPickingsInput {
  readonly selfPickingId: bigint;
  readonly carrierTrackingRef: string | null;
  readonly trackingNumber: string;
  /** self.move_ids. */
  readonly moveIds: readonly bigint[];
  /** Every reachable move with its picking and its own orig/dest edges. */
  readonly moves: readonly MoveGraphNode[];
}

/**
 * `send_to_shipper` (:155-189) related pickings: when the picking already
 * carries this tracking number the set starts empty, otherwise with the
 * picking itself; then every upstream and downstream move chain is walked and
 * its pickings are added. Ids keep first-seen order, like the recordset unions.
 */
export function collectRelatedPickingIds(input: RelatedPickingsInput): bigint[] {
  const movesById = new Map(input.moves.map((move) => [move.moveId, move]));
  const related: bigint[] = [];
  const add = (pickingId: bigint) => {
    if (!related.includes(pickingId)) related.push(pickingId);
  };
  const alreadyTracked = Boolean(
    input.carrierTrackingRef && input.carrierTrackingRef.includes(input.trackingNumber),
  );
  if (!alreadyTracked) add(input.selfPickingId);

  const walk = (edge: 'moveOrigIds' | 'moveDestIds') => {
    const accessed = new Set<bigint>();
    const frontier = new Set<bigint>();
    for (const moveId of input.moveIds) {
      for (const nextId of movesById.get(moveId)?.[edge] ?? []) frontier.add(nextId);
    }
    while (frontier.size > 0) {
      for (const moveId of frontier) {
        const pickingId = movesById.get(moveId)?.pickingId;
        if (pickingId != null) add(pickingId);
        accessed.add(moveId);
      }
      const next = new Set<bigint>();
      for (const moveId of frontier) {
        for (const nextId of movesById.get(moveId)?.[edge] ?? []) {
          if (!accessed.has(nextId)) next.add(nextId);
        }
      }
      frontier.clear();
      for (const moveId of next) frontier.add(moveId);
    }
  };

  walk('moveOrigIds');
  walk('moveDestIds');
  return related;
}

export interface RelatedPickingTracking {
  readonly pickingId: bigint;
  readonly trackingRef: string | null;
}

export interface TrackingRefWritePlan {
  /** Pickings without a reference: the tracking number is set. */
  readonly setRefPickingIds: readonly bigint[];
  /** Pickings that already have one: the number is appended after a comma. */
  readonly appendedRefs: readonly {
    readonly pickingId: bigint;
    readonly trackingRef: string;
  }[];
}

/**
 * `send_to_shipper` (:172-176): the tracking number fills the pickings
 * without a reference and is appended to the others.
 */
export function planTrackingRefWrites(
  relatedPickings: readonly RelatedPickingTracking[],
  trackingNumber: string,
): TrackingRefWritePlan {
  return {
    setRefPickingIds: relatedPickings
      .filter((picking) => !picking.trackingRef)
      .map((picking) => picking.pickingId),
    appendedRefs: relatedPickings
      .filter((picking) => Boolean(picking.trackingRef))
      .map((picking) => ({
        pickingId: picking.pickingId,
        trackingRef: `${picking.trackingRef},${trackingNumber}`,
      })),
  };
}

/**
 * `send_to_shipper` (:159-163): with a free-over carrier on a sale order, the
 * exact price is zeroed when the converted amount without delivery reaches the
 * carrier threshold. The sale total and the currency conversion are the
 * caller's.
 */
export function shouldZeroExactPrice(input: {
  readonly freeOver: boolean;
  readonly hasSaleOrder: boolean;
  readonly convertedAmountWithoutDelivery: number;
  readonly carrierAmount: number;
}): boolean {
  if (!input.freeOver || !input.hasSaleOrder) return false;
  return input.convertedAmountWithoutDelivery >= input.carrierAmount;
}

/** `send_to_shipper` (:178-188): the two translated texts joined by a line break. */
export function buildShipmentMessage(shipmentText: string, costText: string): string {
  return `${shipmentText}<br/>${costText}`;
}

export interface TrackingLink {
  readonly name: string;
  readonly url: string;
}

export type TrackingUrlPlan =
  | { readonly kind: 'error'; readonly code: 'noTrackingUrl' }
  | { readonly kind: 'redirect'; readonly url: string }
  | {
      readonly kind: 'trackers';
      readonly trackers: readonly TrackingLink[];
      readonly actionXmlId: 'stock_delivery.act_delivery_trackers_url';
    };

/**
 * `open_website_url` (:218-241): without a URL it is an error; a JSON list of
 * name/URL pairs posts the links and opens the trackers action, any other
 * string redirects to it. The JSON branch falls back to the redirect for
 * non-pair payloads (Odoo would fail iterating them).
 */
export function planOpenTrackingUrl(carrierTrackingUrl: string | null): TrackingUrlPlan {
  if (!carrierTrackingUrl) return { kind: 'error', code: 'noTrackingUrl' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(carrierTrackingUrl);
  } catch {
    return { kind: 'redirect', url: carrierTrackingUrl };
  }
  if (
    !Array.isArray(parsed) ||
    !parsed.every((entry) => Array.isArray(entry) && entry.length >= 2)
  ) {
    return { kind: 'redirect', url: carrierTrackingUrl };
  }
  return {
    kind: 'trackers',
    trackers: parsed.map((entry) => ({ name: String(entry[0]), url: String(entry[1]) })),
    actionXmlId: 'stock_delivery.act_delivery_trackers_url',
  };
}

/**
 * `open_website_url` (:235-237): the tracking links posted to the chatter, one
 * anchor per tracker. The header and the anchor template are translated by the
 * caller.
 */
export function buildTrackingLinksMessage(
  header: string,
  trackers: readonly TrackingLink[],
  formatLink: (tracker: TrackingLink) => string,
): string {
  return trackers.reduce((message, tracker) => message + formatLink(tracker), `${header}<br/>`);
}

export interface CancelledShipment {
  readonly pickingId: bigint;
  readonly trackingRef: string | null;
  readonly clearTrackingRef: true;
}

/** `cancel_shipment` (:243-248): every picking cancels its shipment and clears its reference. */
export function planCancelledShipments(
  pickings: readonly { readonly pickingId: bigint; readonly trackingRef: string | null }[],
): CancelledShipment[] {
  return pickings.map((picking) => ({
    pickingId: picking.pickingId,
    trackingRef: picking.trackingRef,
    clearTrackingRef: true,
  }));
}
