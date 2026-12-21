/**
 * Deferred GST (DGST) balancing decision of l10n_au account.move.
 *
 * Source: l10n_au/models/account_move.py:13-30
 * (OVERRIDE account.move._get_automatic_balancing_account).
 *
 * A move uses the DGST branch only when it is a journal entry with exactly
 * one invoice line and one tax on that line, and the invoice line's account
 * carries exactly the DGST account tag. Then the balancing line goes to the
 * same account as the invoice line, so only the tax lines have a real
 * impact. Every other case keeps the generic result.
 *
 * Odoo compares `tag_ids == env.ref("l10n_au.account_tag_dgst")`: the
 * recordset equality is true only when the account has that single tag.
 */

/** Bare xmlid of the DGST account tag in this bundle (l10n_au. prefix implied). */
export const AU_DGST_ACCOUNT_TAG_XMLID = 'account_tag_dgst';

/** Plain inputs of the decision; the recordset reads are the caller's. */
export interface AuDgstBalancingInput {
  /** account.move.move_type. */
  readonly moveType: string;
  /** len(invoice_line_ids). */
  readonly invoiceLineCount: number;
  /** len(invoice_line_ids.tax_ids): distinct taxes over all invoice lines. */
  readonly taxCount: number;
  /** The single invoice line's account id. */
  readonly lineAccountId: bigint | null;
  /** The single invoice line's account tag xmlids. */
  readonly lineAccountTagXmlids: readonly string[];
  /** What the generic balancing logic returns (super()). */
  readonly fallbackAccountId: bigint | null;
}

/**
 * The account id the automatic balancing line should use: the invoice
 * line's account for the DGST case, otherwise the generic fallback.
 */
export function dgstBalancingAccountId(input: AuDgstBalancingInput): bigint | null {
  const hasSingleLine = input.invoiceLineCount === 1 && input.taxCount === 1;
  if (hasSingleLine && input.moveType === 'entry') {
    const withDgstAccount =
      input.lineAccountTagXmlids.length === 1 &&
      input.lineAccountTagXmlids[0] === AU_DGST_ACCOUNT_TAG_XMLID;
    if (withDgstAccount) return input.lineAccountId;
  }
  return input.fallbackAccountId;
}
