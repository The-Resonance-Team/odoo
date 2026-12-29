// Pure ports of the stock_delivery stock.picking.batch extensions.
// Source: odoo-old/addons/stock_delivery/models/stock_picking_batch.py
// (pinned 67611077d3ee), lines cited per function.
// The ORM sums over recordsets stay with the caller as plain weights.

/**
 * `_is_picking_auto_mergeable` (:9-16): with a maximum batch weight, the
 * picking is mergeable only when the batch plus it stays under the limit.
 */
export function checkPickingAutoMergeableWeight(input: {
  readonly superResult: boolean;
  readonly batchWeight: number;
  readonly pickingWeight: number;
  readonly batchMaxWeight: number;
}): boolean {
  if (!input.batchMaxWeight) return input.superResult;
  return input.superResult && input.batchWeight + input.pickingWeight <= input.batchMaxWeight;
}

/**
 * `_is_line_auto_mergeable` (:18-24): the same check for a move line weight
 * against the wave's moves.
 */
export function checkLineAutoMergeableWeight(input: {
  readonly superResult: boolean;
  readonly waveWeight: number;
  readonly weight: number;
  readonly batchMaxWeight: number;
}): boolean {
  if (!input.batchMaxWeight) return input.superResult;
  return input.superResult && input.waveWeight + input.weight <= input.batchMaxWeight;
}
