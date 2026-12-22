// Liquidity line values for payments that carry checks, Odoo 20
// `l10n_latam_check`. Source:
// odoo-old/addons/l10n_latam_check/models/account_payment.py:225-260.

import { convert, type RateRow } from '@odoo/pkg-currency';

import { isOwnCheckOutboundPayment, liquidityAmount } from './payment-checks';

export interface LiquidityCheckFacts {
  readonly id: bigint;
  readonly name: string | null;
  readonly amount: number;
  /** Required on the check; a date string YYYY-MM-DD. */
  readonly paymentDate: string;
}

export interface MoveLiquidityInput {
  readonly paymentMethodCode: string | null;
  readonly paymentType: string | null;
  /** `payment.currency_id.id`. */
  readonly currencyId: bigint;
  readonly partnerId: bigint | null;
  readonly outstandingAccountId: bigint | null;
  /** `''.join(item[1] for item in _get_aml_default_display_name_list())`. */
  readonly checkSuffix: string;
  /** `l10n_latam_new_check_ids | l10n_latam_move_check_ids`. */
  readonly checks: readonly LiquidityCheckFacts[];
  /** `company_id.currency_id.id` and its rounding. */
  readonly companyCurrencyId: bigint;
  readonly companyCurrencyRounding: number;
  /** `company_id` root, as `pkg-currency` selects rates. */
  readonly rootCompanyId: bigint;
  readonly rateRows: readonly RateRow[];
}

export interface LiquidityLineValues {
  readonly name: string;
  readonly dateMaturity: string;
  readonly amountCurrency: number;
  readonly balance: number;
  /** `Command.set(check.ids)` when an outbound own check creates the line, else none. */
  readonly checkIds: readonly bigint[];
  readonly currencyId: bigint;
  readonly partnerId: bigint | null;
  readonly accountId: bigint | null;
}

/**
 * `_prepare_move_liquidity_lines` (account_payment.py:225-260): one liquidity
 * line per check, signed by the payment type, converted to the company
 * currency at the check's payment date, and linked back to the check for
 * outbound own checks. Null means Odoo delegates to `super()` (no checks).
 */
export function prepareMoveLiquidityLines(input: MoveLiquidityInput): LiquidityLineValues[] | null {
  if (!input.checks.length) return null;
  const isOwnCheckPayment = isOwnCheckOutboundPayment(input.paymentMethodCode, input.paymentType);
  return input.checks.map((check) => {
    const amount = liquidityAmount(input.paymentType, check.amount);
    return {
      // Odoo's %(check_number)s renders a False name as "False".
      name: `Check ${check.name ?? 'False'} - ${input.checkSuffix}`,
      dateMaturity: check.paymentDate,
      amountCurrency: amount,
      balance: convert(
        amount,
        input.currencyId,
        input.companyCurrencyId,
        input.rateRows,
        input.rootCompanyId,
        check.paymentDate,
        input.companyCurrencyRounding,
      ),
      checkIds: isOwnCheckPayment ? [check.id] : [],
      currencyId: input.currencyId,
      partnerId: input.partnerId,
      accountId: input.outstandingAccountId,
    };
  });
}
