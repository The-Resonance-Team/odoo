// Move-side decisions of Odoo 20 `l10n_latam_check`.
// Sources: odoo-old/addons/l10n_latam_check/models/account_move.py and
// models/account_payment.py.

/**
 * `account.move.button_draft` filter (account_move.py:8-12): only moves created
 * by an own-check payment trigger the split-move cleanup.
 */
export function isOwnCheckOriginPayment(paymentMethodCode: string | null): boolean {
  return paymentMethodCode === 'own_checks';
}

export type SplitMoveCleanupAction = 'clearOutstandingLine' | 'draftAndUnlinkMove';

/**
 * `_l10n_latam_check_unlink_split_move` (account_payment.py:173-180) for one
 * check: when the outstanding line belongs to the payment's own move, Odoo
 * just clears the link; otherwise it drafts and deletes that line's move. An
 * absent outstanding line makes the second branch a no-op on an empty
 * recordset.
 */
export function splitMoveCleanupAction(
  paymentMoveId: bigint | null,
  outstandingLineMoveId: bigint | null,
): SplitMoveCleanupAction {
  return paymentMoveId === outstandingLineMoveId ? 'clearOutstandingLine' : 'draftAndUnlinkMove';
}
