// Pure ports of the mrp_product_expiry extension of mrp.production.
// Source: odoo-old/addons/mrp_product_expiry/models/mrp_production.py (pinned
// 67611077d3ee):
//   pre_button_mark_done :10-14
//   _check_expired_lots  :16-31
//   _get_expired_context :33-39
// The raw-move traversal, the ORM and opening the action stay with the caller.

/** One raw move line as the expiry check sees it. */
export interface RawMoveLineLot {
  /** lot_id.id; null when the line has no lot. */
  readonly lotId: bigint | null;
  /** lot_id.product_expiry_alert; false when the line has no lot. */
  readonly lotProductExpiryAlert: boolean;
}

/**
 * The expired lot ids of `_check_expired_lots` (:21): the lots of the raw move
 * lines whose product expiry alert is set, deduplicated in line order like the
 * recordset `.lot_id.ids` (an empty lot is False and never matches).
 */
export function computeExpiredLotIds(moveLines: readonly RawMoveLineLot[]): bigint[] {
  const ids: bigint[] = [];
  const seen = new Set<bigint>();
  for (const line of moveLines) {
    if (!line.lotProductExpiryAlert || line.lotId === null || seen.has(line.lotId)) continue;
    seen.add(line.lotId);
    ids.push(line.lotId);
  }
  return ids;
}

export interface ExpiredContextInput {
  /** The current context, `self.env.context`. */
  readonly context: Readonly<Record<string, unknown>>;
  readonly expiredLotIds: readonly bigint[];
  /** `self.ids`, the productions being marked done. */
  readonly productionIds: readonly bigint[];
}

/**
 * `_get_expired_context` (:33-39): the caller's context with the expired lots
 * as a many2many `default_lot_ids` command and the production ids as
 * `default_production_ids`. Both keys are overridden when already present.
 */
export function computeExpiredContext(input: ExpiredContextInput): Record<string, unknown> {
  return {
    ...input.context,
    default_lot_ids: [[6, 0, [...input.expiredLotIds]]],
    default_production_ids: [...input.productionIds],
  };
}

export interface ExpiredLotsActionInput extends ExpiredContextInput {
  /** The translated action name; 'Confirmation' in English. */
  readonly actionName?: string;
}

/**
 * The action dict of `_check_expired_lots` (:23-31): the expiry confirmation
 * wizard with `views: [(False, 'form')]`.
 */
export function buildExpiredLotsAction(input: ExpiredLotsActionInput): Record<string, unknown> {
  return {
    name: input.actionName ?? 'Confirmation',
    type: 'ir.actions.act_window',
    res_model: 'expiry.picking.confirmation',
    view_mode: 'form',
    views: [[false, 'form']],
    target: 'new',
    context: computeExpiredContext(input),
  };
}

export interface ExpiredLotsCheckInput extends Omit<ExpiredLotsActionInput, 'expiredLotIds'> {
  /** The `skip_expired` context key: the user already confirmed the wizard. */
  readonly skipExpired: boolean;
  readonly moveLines: readonly RawMoveLineLot[];
}

/**
 * `_check_expired_lots` (:16-31): no action once the wizard was confirmed
 * (`skip_expired`) or without an expired lot; otherwise the confirmation
 * action. Null is Odoo's False.
 */
export function computeExpiredLotsCheck(
  input: ExpiredLotsCheckInput,
): Record<string, unknown> | null {
  if (input.skipExpired) return null;
  const expiredLotIds = computeExpiredLotIds(input.moveLines);
  if (expiredLotIds.length === 0) return null;
  return buildExpiredLotsAction({ ...input, expiredLotIds });
}

/**
 * `pre_button_mark_done` (:10-14): the expiry action when there is one, else
 * the super result. The caller runs the super method.
 */
export function computePreButtonMarkDone<T>(
  input: ExpiredLotsCheckInput & { readonly superResult: T },
): Record<string, unknown> | T {
  const action = computeExpiredLotsCheck(input);
  return action ?? input.superResult;
}
