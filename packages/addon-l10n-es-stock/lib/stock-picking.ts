// Pure port of the l10n_es_stock extension of stock.picking.
// Source: odoo-old/addons/l10n_es_stock/models/stock_picking.py (pinned
// 67611077d3ee), lines cited per function.
// The Many2many DeCA attachment history (:12-20) is storage, and
// country_code (:10) is a plain related field with no compute logic, so both
// stay with the caller. The button action returns a plan: the caller raises
// the UserError or opens the wizard.

import { uniqueById } from './recordset';

/** A stock.picking as `action_l10n_es_print_deca` reads it. */
export interface DecaPicking {
  readonly id: bigint;
  readonly name: string;
  /** `picking_type_code`, related to `picking_type_id.code`. */
  readonly pickingTypeCode: string | null;
  readonly state: string;
}

/** The `ir.actions.act_window` opening the DeCA wizard. */
export interface DecaWizardAction {
  readonly type: 'ir.actions.act_window';
  readonly name: string;
  readonly res_model: 'l10n_es.deca.wizard';
  readonly view_mode: 'form';
  readonly target: 'new';
  readonly context: { readonly default_picking_ids: readonly bigint[] };
}

/** The print action: the wizard action, or Odoo's UserError message. */
export type DecaPrintPlan =
  | { readonly kind: 'action'; readonly action: DecaWizardAction }
  | { readonly kind: 'error'; readonly message: string };

/**
 * `action_l10n_es_print_deca` (stock_picking.py:22-41): a DeCA is printed only
 * for deliveries (outgoing operation types), and never for draft or cancelled
 * ones. Odoo raises `UserError` with these English messages (the Spanish
 * translation is not ported); the plan returns the message instead.
 * `filtered` keeps recordset order, and the context carries the outgoing ids.
 */
export function planDecaPrint(pickings: readonly DecaPicking[]): DecaPrintPlan {
  const records = uniqueById(pickings);
  const outgoing = records.filter((picking) => picking.pickingTypeCode === 'outgoing');
  if (outgoing.length === 0) {
    return { kind: 'error', message: 'The DeCA can only be printed for deliveries.' };
  }

  const draft = outgoing.filter(
    (picking) => picking.state === 'draft' || picking.state === 'cancel',
  );
  if (draft.length > 0) {
    return {
      kind: 'error',
      message: `The DeCA cannot be printed for draft or cancelled deliveries: ${draft
        .map((picking) => picking.name)
        .join(', ')}`,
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
      context: { default_picking_ids: outgoing.map((picking) => picking.id) },
    },
  };
}
