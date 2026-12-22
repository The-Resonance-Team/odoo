/**
 * The late payment penalty texts carried into invoice notes (`#PMD#`).
 */

import { formatPenaltyRate } from './numbers';

/**
 * Annual late payment penalty note shown on the invoice.
 *
 * Mirrors `account.move._l10n_fr_pdp_get_late_payment_penalty_note`
 * (`l10n_fr_pdp_penalty_rate/models/account_move.py:65-73`): the stored rate is
 * formatted (`10` or `12.40`) and inserted in the English source string. The
 * `_()` translation is not ported.
 */
export function latePaymentPenaltyNote(rate: number): string {
  return `Late payment penalties at an annual rate of ${formatPenaltyRate(rate)}% are applied if the payment is made after the due date.`;
}

/**
 * Warning logged on the invoice when the automatic rate could not be updated.
 *
 * Mirrors the `_message_log` body built in
 * `account.move._l10n_fr_pdp_set_late_payment_penalties_rate`
 * (`l10n_fr_pdp_penalty_rate/models/account_move.py:47-56`), with the manual
 * rate formatted the same way. The `_()` translation is not ported.
 */
export function latePaymentPenaltyWarning(rate: number): string {
  return `The late payment penalty rate could not be updated. The current rate of ${formatPenaltyRate(rate)}% was used. If necessary, reset the invoice to draft and adjust the rate manually in the Accounting settings, or contact Odoo Support.`;
}

/**
 * Add the `PMD` note to a notes mapping.
 *
 * Mirrors `account.move._l10n_fr_pdp_get_default_notes`
 * (`l10n_fr_pdp_penalty_rate/models/account_move.py:75-79`) and
 * `account.edi.common._get_default_notes`
 * (`l10n_fr_pdp_penalty_rate/models/account_edi_common.py:7-11`): only a
 * non-empty notes mapping is extended, then returned. Null and an empty
 * mapping are returned unchanged, like Python's falsy check.
 */
export function withLatePaymentPenaltyNote(
  notes: Record<string, string> | null | undefined,
  rate: number,
): Record<string, string> | null | undefined {
  if (!notes || Object.keys(notes).length === 0) {
    return notes;
  }
  return { ...notes, PMD: latePaymentPenaltyNote(rate) };
}
