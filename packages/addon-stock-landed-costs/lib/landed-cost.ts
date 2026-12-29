// Pure ports of the stock.landed.cost computes, checks and the picking
// action. Source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// (pinned 67611077d3ee), lines cited per function.
// Recordsets, sequences, mail tracking, views and writes stay in the caller.

/** `target_model` selection (:36-39). */
export const TARGET_MODELS = [{ value: 'picking', label: 'Transfers' }] as const;

export type TargetModel = (typeof TARGET_MODELS)[number]['value'];

/** `state` selection (:54-58). */
export const LANDED_COST_STATES = [
  { value: 'draft', label: 'Draft' },
  { value: 'done', label: 'Posted' },
  { value: 'cancel', label: 'Cancelled' },
] as const;

export type LandedCostState = (typeof LANDED_COST_STATES)[number]['value'];

/** Field defaults (:39, :55): target picking and draft. */
export const LANDED_COST_DEFAULTS = {
  targetModel: 'picking',
  state: 'draft',
} as const satisfies { readonly targetModel: TargetModel; readonly state: LandedCostState };

/** `_order` (:23). */
export const LANDED_COST_ORDER = 'date desc, id desc';

/** `_compute_total_amount` (:72-76): the sum of the cost line price units. */
export function computeTotalAmount(costLines: readonly { readonly priceUnit: number }[]): number {
  return costLines.reduce((total, line) => total + line.priceUnit, 0);
}

/** `_compute_pickings_count` (:77-81): the transfer count. */
export function computePickingsCount(pickingIds: readonly bigint[]): number {
  return pickingIds.length;
}

/**
 * `_get_targeted_move_ids` (:268-269): the moves of the selected transfers,
 * as a recordset union (first occurrence order, duplicates removed).
 */
export function getTargetedMoveIds(
  pickings: readonly { readonly moveIds: readonly bigint[] }[],
): bigint[] {
  const moveIds: bigint[] = [];
  const seen = new Set<bigint>();
  for (const picking of pickings) {
    for (const moveId of picking.moveIds) {
      if (seen.has(moveId)) continue;
      seen.add(moveId);
      moveIds.push(moveId);
    }
  }
  return moveIds;
}

/**
 * `_compute_allowed_product_ids` (:82-86): the products of the targeted
 * moves, deduplicated like the recordset it assigns.
 */
export function computeAllowedProductIds(
  moves: readonly { readonly productId: bigint }[],
): bigint[] {
  const productIds: bigint[] = [];
  const seen = new Set<bigint>();
  for (const move of moves) {
    if (seen.has(move.productId)) continue;
    seen.add(move.productId);
    productIds.push(move.productId);
  }
  return productIds;
}

/**
 * `_onchange_target_model` (:87-91): applying on anything but transfers
 * clears the selected transfers.
 */
export function computePickingIdsOnTargetModelChange(
  targetModel: string,
  pickingIds: readonly bigint[],
): readonly bigint[] {
  if (targetModel !== 'picking') return [];
  return pickingIds;
}

/**
 * `_default_account_journal_id` (:25-28): the journal configured on the
 * company, else the product category's stock journal fallback. Both are ids
 * the caller resolves; null is Odoo's False.
 */
export function selectDefaultAccountJournal(
  companyLcJournalId: bigint | null,
  fallbackJournalId: bigint | null,
): bigint | null {
  return companyLcJournalId ?? fallbackJournalId;
}

/**
 * `_track_log_get_default_subtype` (:102-106): a state change to done on a
 * landed cost uses the open subtype, every other tracked change the default.
 */
export function selectTrackLogDefaultSubtype(input: {
  readonly state: string;
  readonly trackedFieldNames: readonly string[];
  readonly openSubtypeRef: string;
  readonly defaultSubtypeRef: string;
}): string {
  if (input.trackedFieldNames.includes('state') && input.state === 'done') {
    return input.openSubtypeRef;
  }
  return input.defaultSubtypeRef;
}

/** `create` (:92-97): a missing or 'New' name is replaced by the sequence. */
export function isNewLandedCostName(name: string | null | undefined, newLabel: string): boolean {
  const effectiveName = name === undefined ? newLabel : name;
  return effectiveName === newLabel;
}

export const ONLY_DRAFT_CAN_VALIDATE_MESSAGE = 'Only draft landed costs can be validated';

export interface CostValidationFacts {
  readonly state: string;
  /** len(_get_targeted_move_ids()). */
  readonly targetedMoveCount: number;
  /** The translated target_model selection description. */
  readonly targetModelDescription: string;
}

/**
 * `_check_can_validate` (:270-277): every cost must be draft, and each must
 * have targeted moves. Returns the English UserError message, else null; the
 * translation and the raise are the caller's.
 */
export function checkCanValidate(costs: readonly CostValidationFacts[]): string | null {
  if (costs.some((cost) => cost.state !== 'draft')) {
    return ONLY_DRAFT_CAN_VALIDATE_MESSAGE;
  }
  for (const cost of costs) {
    if (!cost.targetedMoveCount) {
      return `Please define ${cost.targetModelDescription} on which those additional costs should apply.`;
    }
  }
  return null;
}

export const VALIDATED_CANNOT_CANCEL_MESSAGE =
  'Validated landed costs cannot be cancelled, but you could create negative landed costs to reverse them';

/**
 * `button_cancel` (:107-112): a done landed cost cannot be cancelled. Returns
 * the English UserError message, else null; the raise is the caller's.
 */
export function checkCanCancel(states: readonly string[]): string | null {
  return states.some((state) => state === 'done') ? VALIDATED_CANNOT_CANCEL_MESSAGE : null;
}

export interface PickingAction {
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'stock.picking';
  readonly view_mode: string;
  readonly res_id?: bigint;
  readonly name?: string;
  readonly domain?: readonly (readonly [string, string, readonly bigint[]])[];
}

/**
 * `action_view_pickings` (:253-266): one transfer opens its form, several open
 * a filtered list, none opens the plain list. The translated name is
 * 'Transfers' in English; the caller translates it.
 */
export function buildPickingAction(pickingIds: readonly bigint[]): PickingAction {
  const action: PickingAction = {
    type: 'ir.actions.act_window',
    res_model: 'stock.picking',
    view_mode: 'list,form',
  };
  if (pickingIds.length === 1) {
    return { ...action, res_id: pickingIds[0], view_mode: 'form' };
  }
  if (pickingIds.length > 1) {
    return {
      ...action,
      name: 'Transfers',
      domain: [['id', 'in', [...pickingIds]]],
    };
  }
  return action;
}
