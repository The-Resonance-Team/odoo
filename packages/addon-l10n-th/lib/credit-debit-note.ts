// Pure Thailand credit/debit note amounts for the invoice report.
//
// Source: odoo-old/addons/l10n_th/models/account_move.py:40-72
// (_l10n_th_get_credit_debit_note_amounts, Odoo 20 @ 67611077d3ee). The move
// recordset and the reversed_entry_id/debit_origin_id links stay in the
// caller.

export interface ThMoveAmount {
  readonly name: string | null;
  /** `_get_accounting_date_source`: invoice_date or date, ISO 'YYYY-MM-DD'. */
  readonly accountingDate: string;
  readonly amountUntaxed: number;
  readonly state: string;
}

export interface ThCreditDebitNoteInput {
  readonly current: ThMoveAmount;
  /** The original move (reversed_entry_id for a credit note, debit_origin_id for a debit note); null returns no amounts. */
  readonly original: ThMoveAmount | null;
  /** `original.reversal_move_ids` (credit) or `original.debit_note_ids` (debit). */
  readonly relatedMoves: readonly ThMoveAmount[];
  /** -1 for a reversal (credit note), 1 for a debit note. */
  readonly sign: -1 | 1;
}

export interface ThCreditDebitNoteAmount {
  readonly label: 'Original Amount' | 'Correct Amount';
  readonly amount: number;
}

/**
 * `_l10n_th_get_credit_debit_note_amounts`: the original amount adjusted by
 * the earlier posted notes of the same chain, then the corrected amount of
 * this note. A related move counts when it is posted and either its
 * accounting date is earlier, or it is the same day and its name sorts before
 * the current name (a current name that is empty or '/' counts as last).
 * ISO date strings compare like Odoo dates; string order is Python's for
 * ASCII names.
 */
export function getThCreditDebitNoteAmounts(
  input: ThCreditDebitNoteInput,
): readonly ThCreditDebitNoteAmount[] {
  if (input.original === null) {
    return [];
  }
  const current = input.current;
  const previousAmount = input.relatedMoves
    .filter(
      (move) =>
        move.state === 'posted' &&
        (move.accountingDate < current.accountingDate ||
          (move.accountingDate === current.accountingDate &&
            (!current.name || current.name === '/' || (move.name ?? '') < current.name))),
    )
    .reduce((sum, move) => sum + move.amountUntaxed, 0);
  const originalAmount = input.original.amountUntaxed + input.sign * previousAmount;
  const correctedAmount = originalAmount + input.sign * current.amountUntaxed;
  return [
    { label: 'Original Amount', amount: originalAmount },
    { label: 'Correct Amount', amount: correctedAmount },
  ];
}
