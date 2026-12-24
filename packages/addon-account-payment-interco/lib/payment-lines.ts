// Pure port of account.payment._seek_for_lines.
//
// Source: odoo-old/addons/account/models/account_payment.py:250-279 (Odoo 20 @
// 67611077d3ee). The caller resolves the liquidity accounts and the company
// transfer account; this function only categorizes the lines.

export interface PaymentLineFacts {
  readonly accountId: number;
  readonly accountType: string;
  /** `line.company_id.transfer_account_id.id`, or null. */
  readonly companyTransferAccountId: number | null;
  /** `line.account_id in payment._get_valid_liquidity_accounts()`. */
  readonly isLiquidityAccount: boolean;
}

export interface CategorizedPaymentLines<T extends PaymentLineFacts> {
  readonly liquidity: T[];
  readonly counterpart: T[];
  readonly writeoff: T[];
}

const VALID_PAYMENT_ACCOUNT_TYPES: readonly string[] = ['asset_receivable', 'liability_payable'];

/**
 * `_seek_for_lines` (account_payment.py:250-279): dispatch payment lines into
 * liquidity, counterpart and write-off groups, then let a lone write-off line
 * fill a missing liquidity or counterpart group.
 */
export function categorizePaymentLines<T extends PaymentLineFacts>(
  lines: readonly T[],
): CategorizedPaymentLines<T> {
  const liquidity: T[] = [];
  const counterpart: T[] = [];
  const writeoff: T[] = [];
  for (const line of lines) {
    if (line.isLiquidityAccount) {
      liquidity.push(line);
    } else if (
      VALID_PAYMENT_ACCOUNT_TYPES.includes(line.accountType) ||
      line.accountId === line.companyTransferAccountId
    ) {
      counterpart.push(line);
    } else {
      writeoff.push(line);
    }
  }
  if (writeoff.length === 1) {
    if (liquidity.length === 0) {
      liquidity.push(...writeoff);
      writeoff.length = 0;
    } else if (counterpart.length === 0) {
      counterpart.push(...writeoff);
      writeoff.length = 0;
    }
  }
  return { liquidity, counterpart, writeoff };
}
