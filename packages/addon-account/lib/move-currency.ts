// Pure port of Odoo 20 account.move._compute_currency_id.
// Source: odoo-old/addons/account/models/account_move.py:1154-1164.

export interface MoveCurrencyInput {
  /** statement_line_id.foreign_currency_id. */
  readonly statementLineForeignCurrencyId?: bigint | null;
  /** journal_id.currency_id. */
  readonly journalCurrencyId?: bigint | null;
  /** The move's current currency_id. */
  readonly currencyId?: bigint | null;
  /** journal_id.company_id.currency_id. */
  readonly journalCompanyCurrencyId?: bigint | null;
}

/**
 * _compute_currency_id (account_move.py:1154-1164): the first set currency of
 * (statement line foreign currency, journal currency, move currency, journal
 * company currency). Like Python's `or` chain, a zero id is skipped and the
 * last operand is returned even when unset.
 */
export function computeMoveCurrency(input: MoveCurrencyInput): bigint | null {
  const chain = [
    input.statementLineForeignCurrencyId,
    input.journalCurrencyId,
    input.currencyId,
    input.journalCompanyCurrencyId,
  ];
  for (const candidate of chain) {
    if (candidate) {
      return candidate;
    }
  }
  return chain[chain.length - 1] ?? null;
}
