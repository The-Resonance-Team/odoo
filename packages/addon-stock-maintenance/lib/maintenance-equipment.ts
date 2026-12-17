// Pure ports of the stock_maintenance extensions of maintenance.equipment.
// Source: odoo-old/addons/stock_maintenance/models/maintenance.py (pinned
// 67611077d3ee):
//   _compute_match_serial       :12-24
//   action_open_matched_serial  :26-44
// The stock.lot read group, the search and opening the action stay in the
// caller.

import type { OdooDomain } from '@odoo/addon-maintenance';

export interface MatchSerialInput {
  /** stock.lot.has_access('read'). */
  readonly canReadLot: boolean;
  /** env.user.has_group('stock.group_production_lot'). */
  readonly hasProductionLotGroup: boolean;
  readonly serialNo: string | null;
  /** _read_group([('name', 'in', serial_nos)], ['name'], ['__count']) as a map. */
  readonly matchedSerialCounts: ReadonlyMap<string, number>;
}

/**
 * `_compute_match_serial` (:12-24): without lot access or the production-lot
 * group the flag is false; otherwise it is set when a lot has the equipment's
 * serial number. Odoo assigns the read-group count to a Boolean field, so the
 * stored value is the count's truthiness.
 */
export function computeMatchSerial(input: MatchSerialInput): boolean {
  if (!input.canReadLot || !input.hasProductionLotGroup) return false;
  if (!input.serialNo) return false;
  return (input.matchedSerialCounts.get(input.serialNo) ?? 0) > 0;
}

export interface OpenMatchedSerialActionInput {
  /** The action dict of `stock.action_production_lot_form`, null when missing. */
  readonly action: Readonly<Record<string, unknown>> | null;
  readonly matchingSerialIds: readonly bigint[];
}

/**
 * `action_open_matched_serial` (:26-44): a single matching serial opens the
 * lot form on it; several (or none) open the list and form filtered to them.
 * Returns null when the action xmlid does not exist (Odoo returns True).
 */
export function buildOpenMatchedSerialAction(
  input: OpenMatchedSerialActionInput,
): Record<string, unknown> | null {
  if (!input.action) return null;
  if (input.matchingSerialIds.length === 1) {
    return {
      ...input.action,
      views: [[false, 'form']],
      res_id: input.matchingSerialIds[0],
    };
  }
  return {
    ...input.action,
    context: {},
    views: [
      [false, 'list'],
      [false, 'form'],
    ],
    domain: [['id', 'in', [...input.matchingSerialIds]]] satisfies OdooDomain,
  };
}
