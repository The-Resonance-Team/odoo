/** One move amount pair used to derive the currency rate. */
export interface KeAmounts {
  readonly amountTotalSigned: number;
  readonly amountTotal: number;
}

/** The move values the currency-rate decision reads. */
export interface KeCurrencyRateInput {
  /** `move.currency_id == move.company_id.currency_id`. */
  readonly currencyIsCompanyCurrency: boolean;
  readonly moveType: string;
  /** `move.reversed_entry_id`, null when the move is not a reversal. */
  readonly reversedEntry: KeAmounts | null;
  readonly amountTotalSigned: number;
  readonly amountTotal: number;
}

/**
 * The currency rate of `_l10n_ke_cu_lines_messages`
 * (l10n_ke_edi_tremol/models/account_move.py:180-187). The device expects
 * Kenyan Shillings: company-currency moves use 1, a refund reuses the original
 * invoice's rate, and everything else uses the move's own signed/total ratio.
 * A zero denominator throws instead of Odoo's ZeroDivisionError.
 */
export function keCurrencyRate(input: KeCurrencyRateInput): number {
  if (input.currencyIsCompanyCurrency) return 1;
  const source =
    input.moveType === 'out_refund' && input.reversedEntry
      ? input.reversedEntry
      : { amountTotalSigned: input.amountTotalSigned, amountTotal: input.amountTotal };
  if (source.amountTotal === 0) {
    throw new RangeError('keCurrencyRate: amount_total is zero');
  }
  return Math.abs(source.amountTotalSigned / source.amountTotal);
}
