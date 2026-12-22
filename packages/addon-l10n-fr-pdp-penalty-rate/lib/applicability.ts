/**
 * Posting applicability of the French late payment penalties.
 */

/** Sale move types without receipts, Odoo's `get_sale_types(False)`. */
export const SALE_MOVE_TYPES = ['out_invoice', 'out_refund'] as const;
/** Sale move types including receipts, Odoo's `get_sale_types(True)`. */
export const SALE_MOVE_TYPES_WITH_RECEIPTS = ['out_invoice', 'out_refund', 'out_receipt'] as const;

export interface LatePaymentPenaltiesApplicabilityInput {
  /** `account.move.state`. */
  state: string;
  /** `account.move.move_type`. */
  moveType: string;
  /** `company.l10n_fr_pdp_late_payment_penalties_applicable`. */
  companyApplicable: boolean;
}

/**
 * Whether a move gets the late payment penalties rate on posting.
 *
 * Mirrors `account.move._l10n_fr_pdp_is_late_payment_penalties_applicable`
 * (`l10n_fr_pdp_penalty_rate/models/account_move.py:17-23`): the move is
 * posted, is a sale document without receipts (`out_invoice`/`out_refund`,
 * `account/models/account_move.py:7397-7401`) and the company is in scope.
 * The partner country is irrelevant, so B2BI invoices qualify too.
 */
export function isLatePaymentPenaltiesApplicable(
  input: LatePaymentPenaltiesApplicabilityInput,
): boolean {
  return (
    input.state === 'posted' &&
    (SALE_MOVE_TYPES as readonly string[]).includes(input.moveType) &&
    input.companyApplicable
  );
}
