// Pure ports of the move filters sale_mrp builds for kit quantities.
// Source: odoo-old/addons/sale_mrp/models/sale_order_line.py:105-130
// (_get_incoming_outgoing_moves_filter) and the inline filters of
// _prepare_qty_delivered (:52-60), which use stock.move._is_incoming and
// _is_outgoing (odoo-old/addons/stock/models/stock_move.py:2941-2951).

/** A stock.location fact used by _is_incoming and _is_outgoing. */
export interface KitLocationFacts {
  /** stock.location.usage. */
  readonly usage: string;
  /** stock.location.company_id is set; omitted means a company is set. */
  readonly hasCompany?: boolean;
}

/** The move facts _get_incoming_outgoing_moves_filter reads. */
export interface KitFilterMove {
  readonly id: bigint;
  readonly state: string;
  /** move.bom_line_id.bom_id. */
  readonly bomId: bigint | null;
  /** move.bom_line_id.bom_id.type. */
  readonly bomType: string | null;
  readonly ruleId: bigint | null;
  readonly warehouseId: bigint | null;
  readonly locationDestUsage: string;
  readonly locationUsage: string;
  /** move.forecasted_location_id.usage, null when unset. */
  readonly forecastedLocationUsage: string | null;
  readonly originReturnedMoveId: bigint | null;
  readonly toRefund: boolean;
}

export interface KitMoveFilters {
  /** Rules that triggered each move chain, in Odoo's discovery order. */
  readonly triggeringRuleIds: readonly (bigint | null)[];
  readonly incomingMoveIds: ReadonlySet<bigint>;
  readonly outgoingMoveIds: ReadonlySet<bigint>;
}

function byId(left: { readonly id: bigint }, right: { readonly id: bigint }): number {
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

/**
 * _get_incoming_outgoing_moves_filter: the first move seen per warehouse (in
 * id order) and every move of an already-seen phantom BoM contributes its rule
 * as a triggering rule. A move is incoming when its rule triggered the chain,
 * its forecasted destination is a customer and it is not a non-refunded return;
 * a move is outgoing when it comes from a customer and is refunded. Cancelled
 * moves and inventory destinations are ignored.
 */
export function classifyKitMoves(moves: readonly KitFilterMove[]): KitMoveFilters {
  const sorted = [...moves].sort(byId);
  const triggeringRuleIds: (bigint | null)[] = [];
  const seenWarehouseIds = new Set<bigint | null>();
  const seenBomIds = new Set<bigint>();
  for (const move of sorted) {
    if (move.bomId !== null && seenBomIds.has(move.bomId)) {
      triggeringRuleIds.push(move.ruleId);
    } else if (!seenWarehouseIds.has(move.warehouseId)) {
      triggeringRuleIds.push(move.ruleId);
      seenWarehouseIds.add(move.warehouseId);
      if (move.bomId !== null && move.bomType === 'phantom') seenBomIds.add(move.bomId);
    }
  }

  const incomingMoveIds = new Set<bigint>();
  const outgoingMoveIds = new Set<bigint>();
  for (const move of moves) {
    const kept = move.state !== 'cancel' && move.locationDestUsage !== 'inventory';
    if (
      kept &&
      triggeringRuleIds.includes(move.ruleId) &&
      move.forecastedLocationUsage === 'customer' &&
      (move.originReturnedMoveId === null || move.toRefund)
    ) {
      incomingMoveIds.add(move.id);
    }
    if (kept && move.locationUsage === 'customer' && move.toRefund) {
      outgoingMoveIds.add(move.id);
    }
  }
  return { triggeringRuleIds, incomingMoveIds, outgoingMoveIds };
}

/** The move facts the delivery filters of _prepare_qty_delivered read. */
export interface KitDeliveryMove {
  readonly id: bigint;
  readonly location: KitLocationFacts;
  readonly locationDest: KitLocationFacts;
  readonly originReturnedMoveId: bigint | null;
  readonly toRefund: boolean;
}

export interface KitDeliveryFilters {
  readonly incomingMoveIds: ReadonlySet<bigint>;
  readonly outgoingMoveIds: ReadonlySet<bigint>;
}

/** stock_move._is_outgoing and _is_incoming share this external-location test. */
function isExternalLocation(location: KitLocationFacts): boolean {
  return (
    location.usage === 'customer' ||
    location.usage === 'supplier' ||
    (location.usage === 'transit' && !(location.hasCompany ?? true))
  );
}

/**
 * _prepare_qty_delivered's inline filters: incoming moves are moves leaving an
 * external location, unless they are a non-refunded return; outgoing moves
 * come from an external location and are refunded.
 */
export function classifyKitDeliveryMoves(moves: readonly KitDeliveryMove[]): KitDeliveryFilters {
  const incomingMoveIds = new Set<bigint>();
  const outgoingMoveIds = new Set<bigint>();
  for (const move of moves) {
    if (
      isExternalLocation(move.locationDest) &&
      (move.originReturnedMoveId === null || move.toRefund)
    ) {
      incomingMoveIds.add(move.id);
    }
    if (isExternalLocation(move.location) && move.toRefund) {
      outgoingMoveIds.add(move.id);
    }
  }
  return { incomingMoveIds, outgoingMoveIds };
}
