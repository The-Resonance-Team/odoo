// Pure port of the DeCA action on stock.picking.batch and of the stock.picking
// action it delegates to.
// Sources (Odoo 20, pinned 67611077d3ee):
//   odoo-old/addons/l10n_es_stock_batch/models/stock_picking_batch.py:24-25
//   odoo-old/addons/l10n_es_stock/models/stock_picking.py:22-41
// The window action is returned as values; opening it, rendering the wizard
// and ORM/DML stay in the caller.

/** The stock.picking fields the action reads: id, name, type code and state. */
export interface DecaPicking {
  readonly id: bigint;
  readonly name: string;
  readonly pickingTypeCode: string | null;
  readonly state: string;
}

/** The window action values `action_l10n_es_print_deca` returns (:34-41). */
export interface DecaActionValues {
  readonly type: 'ir.actions.act_window';
  readonly name: 'Generate DeCA';
  readonly res_model: 'l10n_es.deca.wizard';
  readonly view_mode: 'form';
  readonly target: 'new';
  readonly context: { readonly default_picking_ids: readonly bigint[] };
}

export type DecaActionErrorCode = 'no_delivery' | 'draft_or_cancelled';

/** Odoo raises UserError; the plan carries the same message instead. */
export interface DecaActionError {
  readonly kind: 'error';
  readonly code: DecaActionErrorCode;
  readonly message: string;
  /** The pickings named in the message, in recordset order. */
  readonly pickingNames: readonly string[];
}

export interface DecaActionSuccess {
  readonly kind: 'action';
  readonly action: DecaActionValues;
}

export type DecaActionPlan = DecaActionSuccess | DecaActionError;

/**
 * `self.filtered(lambda p: p.picking_type_code == 'outgoing')`
 * (l10n_es_stock/models/stock_picking.py:23): deliveries only, keeping the
 * recordset order. A recordset is an ordered set, so duplicate ids are
 * collapsed to their first occurrence before filtering.
 */
export function selectDecaDeliveries(pickings: readonly DecaPicking[]): DecaPicking[] {
  const seen = new Set<bigint>();
  const deliveries: DecaPicking[] = [];
  for (const picking of pickings) {
    if (seen.has(picking.id)) continue;
    seen.add(picking.id);
    if (picking.pickingTypeCode === 'outgoing') deliveries.push(picking);
  }
  return deliveries;
}

/**
 * `stock.picking.action_l10n_es_print_deca` (:22-41), the method a batch
 * delegates to: only deliveries are accepted (:23-25); among them none may be
 * draft or cancelled, and the error names them in recordset order (:27-32);
 * otherwise it opens the DeCA wizard for exactly those deliveries (:34-41).
 */
export function planPickingDecaAction(pickings: readonly DecaPicking[]): DecaActionPlan {
  const deliveries = selectDecaDeliveries(pickings);
  if (deliveries.length === 0) {
    return {
      kind: 'error',
      code: 'no_delivery',
      message: 'The DeCA can only be printed for deliveries.',
      pickingNames: [],
    };
  }
  const blocked = deliveries.filter(
    (picking) => picking.state === 'draft' || picking.state === 'cancel',
  );
  if (blocked.length > 0) {
    const pickingNames = blocked.map((picking) => picking.name);
    return {
      kind: 'error',
      code: 'draft_or_cancelled',
      message: `The DeCA cannot be printed for draft or cancelled deliveries: ${pickingNames.join(', ')}`,
      pickingNames,
    };
  }
  return {
    kind: 'action',
    action: {
      type: 'ir.actions.act_window',
      name: 'Generate DeCA',
      res_model: 'l10n_es.deca.wizard',
      view_mode: 'form',
      target: 'new',
      context: { default_picking_ids: deliveries.map((picking) => picking.id) },
    },
  };
}

/**
 * `stock.picking.batch.action_l10n_es_print_deca`
 * (l10n_es_stock_batch/models/stock_picking_batch.py:24-25) is one call,
 * `self.picking_ids.action_l10n_es_print_deca()`, on the whole picking
 * recordset: the delegated method runs once with every picking as self, so the
 * batch plan is the picking plan of all its pickings. An empty batch still runs
 * the method and gets the no-delivery error.
 */
export function planBatchDecaAction(pickings: readonly DecaPicking[]): DecaActionPlan {
  return planPickingDecaAction(pickings);
}
