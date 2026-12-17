// Pure ports of the stock_fleet extensions of stock.picking.type and
// stock.picking.
// Source: odoo-old/addons/stock_fleet/models/stock_picking.py (pinned
// 67611077d3ee), lines cited per function.
// The ORM writes, the report rendering and the action cleanup stay in the
// caller.

import type { LocationTreeNode } from '@odoo/addon-stock';

/**
 * `_compute_dock_ids` (stock_picking.py:27-31): a changed warehouse clears
 * the allowed docks (Odoo writes `Command.clear()`, an empty list here).
 */
export function computeDockIds(input: {
  readonly warehouseChanged: boolean;
  readonly dockIds: readonly bigint[];
}): bigint[] {
  if (input.warehouseChanged && input.dockIds.length > 0) return [];
  return [...input.dockIds];
}

/**
 * `Domain.NEGATIVE_OPERATORS` (odoo/orm/domains.py:126-135): the operators
 * `_search_zip` refuses to invert.
 */
const NEGATIVE_OPERATORS: ReadonlySet<string> = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);

export type ZipDomain = ReadonlyArray<readonly [string, string, unknown]> | null;

/**
 * `_search_zip` (stock_picking.py:39-42): the zip is searched on the partner;
 * negative operators are not supported and return null (Odoo
 * NotImplemented).
 */
export function searchZipDomain(operator: string, value: unknown): ZipDomain {
  if (NEGATIVE_OPERATORS.has(operator)) return null;
  return [['partner_id.zip', operator, value]];
}

export interface PickingBatchWritePlan {
  readonly setMovesDestinationToDock: boolean;
  readonly resetLocation: boolean;
}

/**
 * `StockPicking.write` (stock_picking.py:44-53): after a write that sets a
 * batch, a batch with a dock pushes it to the moves, otherwise the picking
 * locations are reset. A write without `batch_id` plans nothing.
 */
export function planPickingBatchWrite(input: {
  readonly batchIdInVals: boolean;
  readonly batchExists: boolean;
  readonly batchDockId: bigint | null;
}): PickingBatchWritePlan {
  if (!input.batchIdInVals) {
    return { setMovesDestinationToDock: false, resetLocation: false };
  }
  if (input.batchExists && input.batchDockId) {
    return { setMovesDestinationToDock: true, resetLocation: false };
  }
  return { setMovesDestinationToDock: false, resetLocation: true };
}

export interface PickingMoveLocation {
  readonly id: bigint;
  readonly locationDestId: bigint | null;
}

function isInSubtree(
  id: bigint,
  rootId: bigint,
  byId: ReadonlyMap<bigint, LocationTreeNode>,
): boolean {
  const seen = new Set<bigint>();
  let current: bigint | null = id;
  while (current !== null && !seen.has(current)) {
    if (current === rootId) return true;
    seen.add(current);
    current = byId.get(current)?.locationId ?? null;
  }
  return false;
}

/**
 * `_reset_location` (stock_picking.py:55-58): the moves whose destination is
 * not inside the picking destination (Odoo `_child_of`, the location itself
 * included) are the ones to write back to it. The location table is in the
 * caller's order and the result keeps the move order.
 */
export function selectMovesToResetLocation(input: {
  readonly pickingLocationDestId: bigint;
  readonly moves: readonly PickingMoveLocation[];
  readonly locations: readonly LocationTreeNode[];
}): bigint[] {
  const byId = new Map(input.locations.map((location) => [location.id, location]));
  return input.moves
    .filter(
      (move) =>
        move.locationDestId === null ||
        !isInSubtree(move.locationDestId, input.pickingLocationDestId, byId),
    )
    .map((move) => move.id);
}

export interface AutoprintReportAction {
  readonly reportXmlid: string;
  /** The batch ids from the context, or the outgoing pickings' ids. */
  readonly resIds: readonly bigint[];
}

/**
 * `_get_autoprint_report_actions` (stock_picking.py:60-72): outgoing pickings
 * whose operation type auto-prints the CMR get one report action, on the
 * batches being validated when the context has them. The action cleanup and
 * the super actions are the caller's.
 */
export function planAutoprintReportActions(input: {
  readonly pickings: ReadonlyArray<{
    readonly id: bigint;
    readonly pickingTypeCode: string | null;
    readonly autoPrintCmrReport: boolean;
  }>;
  readonly batchesToValidate: readonly bigint[] | null;
}): AutoprintReportAction[] {
  const pickingsToPrint = input.pickings.filter(
    (picking) => picking.pickingTypeCode === 'outgoing' && picking.autoPrintCmrReport,
  );
  if (pickingsToPrint.length === 0) return [];
  if (input.batchesToValidate && input.batchesToValidate.length > 0) {
    return [
      { reportXmlid: 'stock_fleet.action_report_cmr_batch', resIds: input.batchesToValidate },
    ];
  }
  return [
    { reportXmlid: 'stock_fleet.action_report_cmr', resIds: pickingsToPrint.map((p) => p.id) },
  ];
}
