// Pure ports of the account.move.line amount computes (Wave 2 line slice).
// Sources: odoo-old/addons/account/models/account_move_line.py
//   _compute_balance         :841-860
//   _compute_amount_currency :892-899

import { roundCurrency } from '@odoo/pkg-currency';

import type { OpaqueId } from '@odoo/pkg-tax';

import type { MoveLineDisplayType } from './move-line';

const NO_BALANCE_DISPLAY_TYPES = new Set(['line_section', 'line_subsection', 'line_note']);

// ---------------------------------------------------------------------------
// _compute_balance (account_move_line.py:841-860)
// ---------------------------------------------------------------------------

export interface MoveLineBalanceRef {
  readonly id: OpaqueId;
  readonly balance: number;
}

export interface MoveLineBalanceInput {
  readonly displayType: MoveLineDisplayType;
  /** `line.move_id.is_invoice(include_receipts=True)`. */
  readonly moveIsInvoice: boolean;
  /** `env['account.move.line'].browse(context['line_ids'])`: the stored lines. */
  readonly existingLines: readonly MoveLineBalanceRef[];
  /** `line.move_id.line_ids._origin`: the stored counterparts of the move lines. */
  readonly outdatedLines: readonly MoveLineBalanceRef[];
  /** `line.move_id.line_ids - line`: the other in-memory lines. */
  readonly newLines: readonly MoveLineBalanceRef[];
}

/**
 * _compute_balance: a section or note has no balance, an invoice line starts at
 * zero, and any other line balances its entry, `-sum(existing - outdated +
 * new)`. The three sets keep Python's recordset identity: subtraction removes
 * the outdated ids and the union adds the new ones, by id, not by value.
 */
export function computeMoveLineBalance(input: MoveLineBalanceInput): number | false {
  if (NO_BALANCE_DISPLAY_TYPES.has(input.displayType)) return false;
  if (input.moveIsInvoice) return 0;
  const existing = new Map(input.existingLines.map((line) => [line.id, line]));
  for (const line of input.outdatedLines) existing.delete(line.id);
  const seen = new Set(existing.keys());
  const balances = [...existing.values()].map((line) => line.balance);
  for (const line of input.newLines) {
    if (!seen.has(line.id)) {
      seen.add(line.id);
      balances.push(line.balance);
    }
  }
  // Python: -sum([]) is the int 0, not -0.0.
  if (balances.length === 0) return 0;
  return -balances.reduce((sum, balance) => sum + balance, 0);
}

// ---------------------------------------------------------------------------
// _compute_amount_currency (account_move_line.py:892-899)
// ---------------------------------------------------------------------------

export interface MoveLineAmountCurrencyInput {
  /** `line.amount_currency` before the compute; False when unset. */
  readonly amountCurrency: number | false;
  readonly balance: number;
  readonly currencyRate: number;
  readonly currencyId: OpaqueId;
  readonly companyCurrencyId: OpaqueId;
  /** `line.currency_id.rounding`. */
  readonly currencyRounding: number;
  readonly moveIsInvoice: boolean;
}

/**
 * _compute_amount_currency: an unset amount is the balance at the currency
 * rate, and a company-currency line of a non-invoice is its balance.
 */
export function computeMoveLineAmountCurrency(input: MoveLineAmountCurrencyInput): number {
  let amountCurrency = input.amountCurrency;
  if (amountCurrency === false) {
    amountCurrency = roundCurrency(input.balance * input.currencyRate, input.currencyRounding);
  }
  if (input.currencyId === input.companyCurrencyId && !input.moveIsInvoice) {
    amountCurrency = input.balance;
  }
  return amountCurrency;
}
