import { compareCurrencyAmounts, isCurrencyZero } from '@odoo/pkg-currency';

/** The `withhold` selection of the payment register (`payment`, `withhold`, `withhold_pay`). */
export type WithholdMode = 'payment' | 'withhold' | 'withhold_pay';

/** One withholding line as the payment checks read it. */
export interface PaymentWithholdingLineRef {
  /** `line.tax_id.id`; the warning lists each tax once, like `lines.tax_id.mapped('name')`. */
  readonly taxId: bigint;
  /** `line.name`, the certificate number; Odoo's False is null. */
  readonly name: string | false | null;
  /** `line.withholding_sequence_id`. */
  readonly withholdingSequenceId: bigint | null;
  /** `line.tax_id.name`, interpolated in the error message. */
  readonly taxName: string;
}

/** Input of `checkWithholdingLineSequenceNumber`. */
export interface PaymentWithholdingCheckValues {
  readonly countryCode: string | null;
  /** `payment.state`. */
  readonly state: string;
  readonly lines: readonly PaymentWithholdingLineRef[];
}

/**
 * `_check_withholding_line_sequence_number` (account_payment.py:9-18):
 * Argentine withholdings are certificates, so a paid or reconciled payment
 * needs a number (or a sequence) on every withholding line. Returns the first
 * Odoo ValidationError message or null.
 */
export function checkWithholdingLineSequenceNumber(
  values: PaymentWithholdingCheckValues,
): string | null {
  if (values.countryCode !== 'AR' || !['paid', 'reconciled'].includes(values.state)) {
    return null;
  }
  for (const line of values.lines) {
    if (!line.name && !line.withholdingSequenceId) {
      return `Please enter Sequence Number for tax ${line.taxName}`;
    }
  }
  return null;
}

/**
 * `_compute_withholding_hide_name` (account_payment.py:20-24 and
 * account_payment_register.py:185-189): Argentina always displays the
 * sequence/certificate number column; every other country keeps the generic
 * value the caller passes.
 */
export function computeWithholdingHideName(
  countryCode: string | null,
  genericValue: boolean,
): boolean {
  return countryCode === 'AR' ? false : genericValue;
}

/** One move the default withhold decision reads. */
export interface MoveWithholdingResidual {
  readonly countryCode: string | null;
  /** `move.withholding_net_residual_amount_currency`. */
  readonly withholdingNetResidualAmountCurrency: number;
}

/**
 * `_get_default_withhold` (account_payment_register.py:10-15): withhold and
 * pay when the documents still have a net residual, withhold only otherwise.
 * Returns null when Odoo would delegate to `super()` (no move, or a non-AR one).
 */
export function defaultWithhold(moves: readonly MoveWithholdingResidual[]): WithholdMode | null {
  if (moves.length === 0 || moves.some((move) => move.countryCode !== 'AR')) return null;
  const netResidual = moves.reduce(
    (total, move) => total + move.withholdingNetResidualAmountCurrency,
    0,
  );
  return netResidual > 0 ? 'withhold_pay' : 'withhold';
}

/**
 * `_l10n_ar_set_amount_from_withholdings` (account_payment_register.py:79-83):
 * a withholding-only payment is worth what it withholds. Odoo protects the
 * line fields while assigning, so the caller writes the result.
 */
export function amountFromWithholdings(lines: readonly { readonly amount: number }[]): number {
  return lines.reduce((total, line) => total + line.amount, 0);
}

/** One entry of the wizard's `actionable_errors`. */
export interface ActionableError {
  readonly message: string;
  readonly level: 'info' | 'warning';
}

/** The wizard's `actionable_errors` mapping, keyed by its Odoo error key. */
export type ActionableErrors = Readonly<Record<string, ActionableError>>;

/** Input of `computeActionableErrors`. */
export interface ActionableErrorsValues {
  readonly countryCode: string | null;
  readonly canEditWizard: boolean;
  readonly canGroupPayments: boolean;
  readonly groupPayment: boolean;
  readonly lines: readonly PaymentWithholdingLineRef[];
  /** `res.currency.rounding` of `currency_id or company_currency_id`. */
  readonly currencyRounding: number;
  /** `wizard.l10n_latam_checks_amount`. */
  readonly checksAmount: number;
  /** `wizard.withholding_net_amount`. */
  readonly withholdingNetAmount: number;
}

/**
 * The Argentine part of `_compute_actionable_errors`
 * (account_payment_register.py:102-136): a grouping warning when the
 * withholdings cannot be registered against the selected documents, a
 * sequence warning for lines without a certificate number, and an adjustment
 * warning when the check total and the net amount did not converge. The
 * generic errors of `super()` are the caller's and stay untouched.
 */
export function computeActionableErrors(values: ActionableErrorsValues): ActionableErrors {
  if (values.countryCode !== 'AR') return {};
  const errors: Record<string, ActionableError> = {};
  if (!values.canEditWizard || (values.canGroupPayments && !values.groupPayment)) {
    errors.l10n_ar_withholding_grouping_warning = {
      message:
        "You can't register withholdings when paying invoices of different partners or same partner without grouping",
      level: 'info',
    };
  }
  const linesWithoutSequence = values.lines.filter(
    (line) => !line.name && !line.withholdingSequenceId,
  );
  if (linesWithoutSequence.length > 0) {
    // `lines_without_sequence.tax_id.mapped('name')`: a recordset of taxes, so
    // one name per tax even when several lines share it.
    const taxNames: string[] = [];
    const seenTaxIds = new Set<bigint>();
    for (const line of linesWithoutSequence) {
      if (seenTaxIds.has(line.taxId)) continue;
      seenTaxIds.add(line.taxId);
      taxNames.push(line.taxName);
    }
    errors.l10n_ar_withholding_sequence_warning = {
      message: `Please enter Sequence Number for tax ${taxNames.join(', ')}`,
      level: 'warning',
    };
  }
  if (
    !isCurrencyZero(values.checksAmount, values.currencyRounding) &&
    compareCurrencyAmounts(
      values.checksAmount,
      values.withholdingNetAmount,
      values.currencyRounding,
    ) !== 0
  ) {
    errors.l10n_ar_adjustment_warning = {
      message:
        'Adjust total amount or withholdings amount so that the check amount is the correct one.',
      level: 'warning',
    };
  }
  return errors;
}

/**
 * The chart-template account reference `_compute_withholding_outstanding_account_id`
 * looks up for a payment type (account_payment_register.py:138-149).
 */
export function withholdingOutstandingAccountRef(paymentType: 'inbound' | 'outbound'): string {
  return paymentType === 'inbound'
    ? 'account_journal_payment_debit_account_id'
    : 'account_journal_payment_credit_account_id';
}

/** Input of `computeWithholdingOutstandingAccount`. */
export interface WithholdingOutstandingAccountValues {
  readonly countryCode: string | null;
  readonly withhold: WithholdMode;
  readonly paymentType: 'inbound' | 'outbound';
  readonly withholdingOutstandingAccountId: bigint | null;
  readonly withholdingPaymentAccountId: bigint | null;
  /** `chart_template.ref(withholdingOutstandingAccountRef(...), raise_if_not_found=False)`. */
  readonly chartOutstandingAccountId: bigint | null;
  /** `company_id.transfer_account_id`. */
  readonly transferAccountId: bigint | null;
}

/**
 * The Argentine branch of `_compute_withholding_outstanding_account_id`
 * (account_payment_register.py:138-149): a withholding that is not paid
 * through a payment method falls back to the chart's outstanding payment
 * account, then to the company transfer account. Returns the value the field
 * should take; outside the branch the generic value is kept.
 */
export function computeWithholdingOutstandingAccount(
  values: WithholdingOutstandingAccountValues,
): bigint | null {
  if (values.countryCode !== 'AR' || values.withhold === 'payment') {
    return values.withholdingOutstandingAccountId;
  }
  if (values.withholdingOutstandingAccountId || values.withholdingPaymentAccountId) {
    return values.withholdingOutstandingAccountId;
  }
  return values.chartOutstandingAccountId ?? values.transferAccountId;
}
