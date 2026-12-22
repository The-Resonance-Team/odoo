/**
 * ZATCA reason propagation of the l10n_sa debit-note and reversal wizards
 * (l10n_sa/wizard/account_debit_note.py:10-13 and
 * l10n_sa/wizard/account_move_reversal.py:10-13): the wizard's reason is added
 * to the values the account wizard prepares for the new move.
 */
export function debitNoteValues<T extends Record<string, unknown>>(
  base: T,
  reason: string | null,
): T & { l10n_sa_reason: string | null } {
  return { ...base, l10n_sa_reason: reason };
}

export function reversalValues<T extends Record<string, unknown>>(
  base: T,
  reason: string | null,
): T & { l10n_sa_reason: string | null } {
  return { ...base, l10n_sa_reason: reason };
}
