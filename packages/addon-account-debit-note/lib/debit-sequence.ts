// Pure port of account_debit_note/account.journal and the account.move
// sequence decisions.
//
// Source: odoo-old/addons/account_debit_note/models/account_journal.py and
// models/account_move.py (Odoo 20 @ 67611077d3ee). SQL composition, sequence
// allocation and writes stay in the caller.

/**
 * `_compute_debit_sequence` (account_journal.py:15-18): sale and purchase
 * journals get a dedicated debit note sequence.
 */
export function computeDebitSequence(journalType: string | null): boolean {
  return journalType === 'sale' || journalType === 'purchase';
}

/**
 * `_get_last_sequence_domain` (account_move.py:38-42): with a dedicated debit
 * sequence the domain also filters on the debit origin, NOT NULL for a debit
 * note and NULL otherwise. Null means no extra condition.
 */
export function debitOriginFilter(input: {
  readonly debitSequence: boolean;
  readonly hasDebitOrigin: boolean;
}): 'notNull' | 'null' | null {
  if (!input.debitSequence) {
    return null;
  }
  return input.hasDebitOrigin ? 'notNull' : 'null';
}

/**
 * `_get_starting_sequence` (account_move.py:44-52): a debit note on a sale or
 * purchase invoice in a journal with a dedicated debit sequence starts with
 * 'D'.
 */
export function computeStartingSequence(
  startingSequence: string,
  input: {
    readonly debitSequence: boolean;
    readonly hasDebitOrigin: boolean;
    readonly moveType: string;
  },
): string {
  if (
    input.debitSequence &&
    input.hasDebitOrigin &&
    (input.moveType === 'in_invoice' || input.moveType === 'out_invoice')
  ) {
    return 'D' + startingSequence;
  }
  return startingSequence;
}

/**
 * `_compute_debit_count` (account_move.py:16-22): the per-origin count from
 * the read group, defaulting to Odoo's 0.0 for an invoice without debit notes.
 */
export function countDebitNotes(
  rows: readonly { readonly originId: number; readonly count: number }[],
  ids: readonly number[],
): Map<number, number> {
  const counts = new Map(rows.map((row) => [row.originId, row.count]));
  return new Map(ids.map((id) => [id, counts.get(id) ?? 0]));
}
