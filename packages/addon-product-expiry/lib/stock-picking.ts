// Pure ports of the product_expiry extensions of stock.picking.
// Source: odoo-old/addons/product_expiry/models/stock_picking.py (pinned
// 67611077d3ee):
//   _pre_action_done_hook          :11-19
//   _check_expired_lots            :21-23
//   _action_generate_expired_wizard :25-48
//   _get_expired_move_lines        :50-54
// The wizard, its view lookup and opening the action are the caller's.

import { compareOdooDateTimes, type OdooDateTime } from './dates';

export interface MoveLineExpiryFacts {
  readonly picked: boolean;
  /** lot_id.product_expiry_alert. */
  readonly lotProductExpiryAlert: boolean;
  readonly removalDate: OdooDateTime | null;
  readonly pickingId: bigint;
  readonly lotId: bigint | null;
  readonly lotName: string | null;
  readonly productDisplayName: string | null;
}

/**
 * `_get_expired_move_lines` (:50-54): picked move lines whose lot is expired
 * or whose removal date is reached.
 */
export function selectExpiredMoveLines<T extends MoveLineExpiryFacts>(
  moveLines: readonly T[],
  now: OdooDateTime,
): T[] {
  return moveLines.filter(
    (line) =>
      line.picked &&
      (line.lotProductExpiryAlert ||
        (line.removalDate !== null && compareOdooDateTimes(line.removalDate, now) <= 0)),
  );
}

/** `_check_expired_lots` (:21-23): the pickings of the expired move lines. */
export function computeExpiredPickingIds(moveLines: readonly MoveLineExpiryFacts[]): bigint[] {
  const ids: bigint[] = [];
  const seen = new Set<bigint>();
  for (const line of moveLines) {
    if (!seen.has(line.pickingId)) {
      seen.add(line.pickingId);
      ids.push(line.pickingId);
    }
  }
  return ids;
}

export interface PreActionDoneHookInput {
  /** Whether the super hook returned True (any other result passes through). */
  readonly resIsTrue: boolean;
  /** The `skip_expired` context key: the user already confirmed the wizard. */
  readonly skipExpired: boolean;
  readonly expiredPickingIds: readonly bigint[];
}

export interface PreActionDoneHookDecision {
  readonly warn: boolean;
  readonly pickingIds: readonly bigint[];
}

/**
 * `_pre_action_done_hook` (:11-19): a successful super hook warns about
 * expired lots unless the wizard was already confirmed, and only when an
 * expired picking exists.
 */
export function computePreActionDoneHook(input: PreActionDoneHookInput): PreActionDoneHookDecision {
  const warn = input.resIsTrue && !input.skipExpired && input.expiredPickingIds.length > 0;
  return { warn, pickingIds: warn ? input.expiredPickingIds : [] };
}

export interface ExpiredWizardActionInput {
  readonly viewId: number;
  /** self.ids, the pickings being validated. */
  readonly pickingIds: readonly bigint[];
  /** expired_move_lines.lot_id.ids, in line order. */
  readonly expiredLotIds: readonly bigint[];
  /** The first expired line's product display name and lot name. */
  readonly expiredProductName: string | null;
  readonly expiredLotName: string | null;
  readonly context: Readonly<Record<string, unknown>>;
  /** The translated action name, 'Confirmation' in English. */
  readonly actionName?: string;
}

/**
 * `_action_generate_expired_wizard` (:25-48): the act_window dict for the
 * expiry confirmation wizard, with the pickings, expired lots and first
 * expired line's names in the context.
 */
export function buildExpiredWizardAction(input: ExpiredWizardActionInput): Record<string, unknown> {
  return {
    name: input.actionName ?? 'Confirmation',
    type: 'ir.actions.act_window',
    res_model: 'expiry.picking.confirmation',
    view_mode: 'form',
    views: [[input.viewId, 'form']],
    view_id: input.viewId,
    target: 'new',
    context: {
      ...input.context,
      default_picking_ids: [[6, 0, [...input.pickingIds]]],
      default_lot_ids: [[6, 0, [...input.expiredLotIds]]],
      expired_product_name: input.expiredProductName,
      expired_lot_name: input.expiredLotName,
    },
  };
}
