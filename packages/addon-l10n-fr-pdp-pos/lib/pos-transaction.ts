// Pure port of l10n_fr_pdp_pos/account.move overrides for POS transactions.
//
// Source: odoo-old/addons/l10n_fr_pdp_pos/models/account_move.py
// (Odoo 20 @ 67611077d3ee). Recordsets, sudo(), the ORM and the parent
// l10n_fr_pdp computes stay in the caller; the facts below are plain values.

/**
 * The account.move fields the l10n_fr_pdp_pos overrides read, as plain
 * values: `move_type`, the `pos_session_ids` relation (only its
 * emptiness matters) and the `reversed_pos_order_id` many2one id.
 */
export interface PosMoveFacts {
  readonly moveType: string;
  /** `pos_session_ids`: a non-empty relation is truthy in Odoo. */
  readonly posSessionIds?: readonly number[] | null;
  /** `reversed_pos_order_id`: many2one id, or unset. */
  readonly reversedPosOrderId?: number | null;
}

/**
 * `_l10n_fr_pdp_reports_pos_is_transaction_entry`
 * (l10n_fr_pdp_pos/models/account_move.py:7-8): a customer invoice that
 * belongs to a POS session and is not the reversal of a POS order is
 * reported as a POS transaction entry. Odoo reads the fields through
 * `sudo()`; with plain values that is irrelevant.
 */
export function reportsPosIsTransactionEntry(facts: PosMoveFacts): boolean {
  return (
    facts.moveType === 'out_invoice' &&
    Boolean(facts.posSessionIds?.length) &&
    !facts.reversedPosOrderId
  );
}

/**
 * `_l10n_fr_pdp_is_sale` (l10n_fr_pdp_pos/models/account_move.py:10-11):
 * the parent decision is extended, never narrowed, so a POS transaction
 * entry counts as a sale even when the parent says otherwise. The parent
 * implementation (`is_sale_document(include_receipts=True)`,
 * l10n_fr_pdp/models/account_move.py:580-582) is the caller's
 * `baseIsSale`.
 */
export function isSaleForPos(baseIsSale: boolean, facts: PosMoveFacts): boolean {
  return baseIsSale || reportsPosIsTransactionEntry(facts);
}

/**
 * `_l10n_fr_pdp_get_matched_transactions`
 * (l10n_fr_pdp_pos/models/account_move.py:13-16): for a POS transaction
 * entry Odoo returns `None` without calling `super()`, so the move is
 * never treated as the payment of another transaction. `true` means
 * suppress the parent matching; `false` means delegate to it.
 */
export function suppressesMatchedTransactions(facts: PosMoveFacts): boolean {
  return reportsPosIsTransactionEntry(facts);
}
