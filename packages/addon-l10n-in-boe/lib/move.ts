// Pure port of the account.move and wizard move decisions of l10n_in_boe.
// Sources: odoo-old/addons/l10n_in_boe/models/account_move.py:7-21,
// odoo-old/addons/l10n_in_boe/wizard/l10n_in_boe_wizard.py:10-18,57-71,244-263
// and odoo-old/addons/l10n_in_boe/views/account_move_views.xml:24-28
// (Odoo 20 @ 67611077d3ee).
import type {
  BoeInvoiceLine,
  BoeMove,
  BoeMoveDefaults,
  BoePicking,
  BoeWizardAction,
} from './types';

/** The GST treatment a Bill of Entry requires (l10n_in's selection value). */
export const OVERSEAS_GST_TREATMENT = 'overseas';

/**
 * The Bill Of Entry button condition
 * (account_move_views.xml:24-28): `invisible="move_type != 'in_invoice' or
 * state != 'posted' or l10n_in_gst_treatment != 'overseas'"`, negated. The
 * same per-move predicate is the last check of `_check_valid_boe_moves`
 * (l10n_in_boe_wizard.py:260).
 */
export function isBoeEligible(move: Pick<BoeMove, 'moveType' | 'state' | 'gstTreatment'>): boolean {
  return (
    move.moveType === 'in_invoice' &&
    move.state === 'posted' &&
    move.gstTreatment === OVERSEAS_GST_TREATMENT
  );
}

/**
 * `action_l10n_in_open_boe_wizard` (account_move.py:7-21): the window action
 * whose context prefills the wizard from the first selected move that has a
 * shipping bill number. Odoo `False` values become null. The action name is
 * the English source string (the `_()` translation is not ported).
 */
export function boeWizardAction(moves: readonly BoeMove[]): BoeWizardAction {
  const move = moves.find((candidate) => Boolean(candidate.shippingBillNumber)) ?? null;
  return {
    type: 'ir.actions.act_window',
    name: 'Create Bill Of Entry',
    resModel: 'l10n_in.boe.wizard',
    viewMode: 'form',
    target: 'new',
    context: {
      default_move_ids: moves.map((candidate) => candidate.id),
      default_l10n_in_shipping_bill_number: move?.shippingBillNumber ?? null,
      default_l10n_in_shipping_bill_date: move?.shippingBillDate ?? null,
      default_l10n_in_shipping_port_code_id: move?.shippingPortCodeId ?? null,
    },
  };
}

/**
 * `_check_valid_boe_moves` (l10n_in_boe_wizard.py:244-263), also run by
 * `default_get` (10-18) and the `move_ids` constraint (132-136): one company,
 * one vendor (commercial partner), one document currency, and every move a
 * posted vendor bill with an Overseas GST treatment. Odoo raises a UserError
 * on the first failure; this returns that message, in the same order.
 */
export function checkValidBoeMoves(moves: readonly BoeMove[]): string | null {
  if (new Set(moves.map((move) => move.companyId)).size > 1) {
    return 'All selected records must belong to the same company to create a Bill of Entry.';
  }
  if (new Set(moves.map((move) => move.commercialPartnerId)).size > 1) {
    return 'All selected records must belong to the same vendor to create a Bill of Entry.';
  }
  if (new Set(moves.map((move) => move.currencyId)).size > 1) {
    return 'All selected records must have same document currency to create a Bill of Entry.';
  }
  if (moves.some((move) => !isBoeEligible(move))) {
    return "You can only create a Bill of Entry for posted Vendor Bills with an 'Overseas' GST Treatment.";
  }
  return null;
}

/**
 * `_compute_move_defaults` (l10n_in_boe_wizard.py:57-62): company currency,
 * document currency and source partner from the selected moves. Odoo assigns
 * the whole recordset to a Many2one, which requires a singleton; the caller
 * validates the moves first, so the first move carries those values. No move
 * means Odoo's empty recordset, i.e. null.
 */
export function moveDefaults(moves: readonly BoeMove[]): BoeMoveDefaults {
  const move = moves[0];
  return {
    companyCurrencyId: move?.companyCurrencyId ?? null,
    currencyId: move?.currencyId ?? null,
    sourcePartnerId: move?.commercialPartnerId ?? null,
  };
}

/**
 * `_compute_picking_ids` (l10n_in_boe_wizard.py:64-71): the done incoming
 * transfers of the purchase orders behind the selected bills' invoice lines.
 * Odoo reads a recordset, so this returns each matching transfer once, in the
 * input order; the ORM ordering of `purchase_order.picking_ids` is not
 * modelled.
 */
export function selectValidPickingIds(
  invoiceLines: readonly Pick<BoeInvoiceLine, 'purchaseOrderId'>[],
  pickings: readonly BoePicking[],
): number[] {
  const orderIds = new Set<number>();
  for (const line of invoiceLines) {
    if (line.purchaseOrderId !== null) orderIds.add(line.purchaseOrderId);
  }
  return pickings
    .filter(
      (picking) =>
        picking.purchaseOrderId !== null &&
        orderIds.has(picking.purchaseOrderId) &&
        picking.state === 'done' &&
        picking.pickingTypeCode === 'incoming',
    )
    .map((picking) => picking.id);
}
