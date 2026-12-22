// Pure MyInvois document sequence decisions.
// Source: odoo-old/addons/l10n_my_edi/models/myinvois_document.py
// The sequence mixin, SQL search and sequence storage stay in the caller.

/**
 * `_get_starting_sequence` (myinvois_document.py:265-274): credit notes use
 * the refund sequence when the journal has one, debit notes the debit
 * sequence, and everything else the regular one. The prefix is
 * `C<code>`, `CR<code>` or `CD<code>`, followed by the year and `00000`.
 */
export function startingSequence(input: {
  readonly journalCode: string;
  readonly issuanceYear: number;
  readonly moveType: 'out_invoice' | 'out_refund' | 'in_invoice' | 'in_refund';
  readonly isDebitNote: boolean;
  readonly journalRefundSequence: boolean;
  readonly journalDebitSequence: boolean;
}): string {
  const year = input.issuanceYear;
  if (input.moveType === 'out_refund' || input.moveType === 'in_refund') {
    if (!input.isDebitNote && input.journalRefundSequence) {
      return `CR${input.journalCode}/${year}/00000`;
    }
  }
  if (
    input.isDebitNote &&
    input.journalDebitSequence &&
    (input.moveType === 'in_invoice' || input.moveType === 'out_invoice')
  ) {
    return `CD${input.journalCode}/${year}/00000`;
  }
  return `C${input.journalCode}/${year}/00000`;
}
