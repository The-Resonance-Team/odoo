// Pure ports of the amount helpers of the Odoo 20 payment register.
// Source: odoo-old/addons/account/wizard/account_payment_register.py
//   _convert_to_wizard_currency :631-660
//   _get_total_amounts_to_pay   :662-735
//
// Installments (`_get_installments_data`) are computed by the account move
// line and supplied by the caller; these functions classify and convert them.

export interface InstallmentRef {
  readonly lineId: bigint;
  /** `line.display_type`. */
  readonly lineDisplayType: string;
  /** `line.currency_id.id`. */
  readonly lineCurrencyId: bigint;
  /** `line.amount_residual`. */
  readonly lineAmountResidual: number;
  /** `line.amount_residual_currency`. */
  readonly lineAmountResidualCurrency: number;
  /** The installment type: 'early_payment_discount', 'overdue', 'next', 'before_date', ... */
  readonly type: string;
  readonly amountResidual: number;
  readonly amountResidualCurrency: number;
}

export type ConvertAmount = (
  amount: number,
  fromCurrencyId: bigint,
  toCurrencyId: bigint,
) => number;

export interface WizardCurrencyInput {
  readonly wizardCurrencyId: bigint;
  readonly companyCurrencyId: bigint;
  /** `currency._convert(amount, to, company, payment_date)`, bound by the caller. */
  readonly convert: ConvertAmount;
}

/**
 * _convert_to_wizard_currency (account_payment_register.py:631-660): sums the
 * installments per line currency, then converts each currency total to the
 * wizard currency: same currency uses the residual in currency; a foreign
 * source line with a company-currency wizard converts its currency residual;
 * a company-currency source line with a foreign wizard converts its company
 * residual; anything else converts the company residual to the wizard
 * currency. Per-currency totals keep first-seen order like a defaultdict.
 */
export function convertToWizardCurrency(
  installments: readonly InstallmentRef[],
  input: WizardCurrencyInput,
): number {
  const totals = new Map<bigint, { amountResidual: number; amountResidualCurrency: number }>();
  for (const installment of installments) {
    const total = totals.get(installment.lineCurrencyId) ?? {
      amountResidual: 0,
      amountResidualCurrency: 0,
    };
    total.amountResidual += installment.amountResidual;
    total.amountResidualCurrency += installment.amountResidualCurrency;
    totals.set(installment.lineCurrencyId, total);
  }
  let totalAmount = 0;
  for (const [currencyId, amounts] of totals) {
    if (currencyId === input.wizardCurrencyId) {
      totalAmount += amounts.amountResidualCurrency;
    } else if (
      currencyId !== input.companyCurrencyId &&
      input.wizardCurrencyId === input.companyCurrencyId
    ) {
      totalAmount += input.convert(
        amounts.amountResidualCurrency,
        currencyId,
        input.companyCurrencyId,
      );
    } else if (
      currencyId === input.companyCurrencyId &&
      input.wizardCurrencyId !== input.companyCurrencyId
    ) {
      totalAmount += input.convert(
        amounts.amountResidual,
        input.companyCurrencyId,
        input.wizardCurrencyId,
      );
    } else {
      totalAmount += input.convert(
        amounts.amountResidual,
        input.companyCurrencyId,
        input.wizardCurrencyId,
      );
    }
  }
  return totalAmount;
}

export interface TotalAmountsToPay {
  /** Default amount shown in the wizard. */
  readonly amountByDefault: number;
  readonly fullAmount: number;
  /** Used to compute the difference for the early payment discount. */
  readonly amountForDifference: number;
  readonly fullAmountForDifference: number;
  readonly epdApplied: boolean;
  /** The first installment mode seen, or null. */
  readonly installmentMode: string | null;
  /** The lines of the default and discount installments, in order. */
  readonly lineIds: readonly bigint[];
}

export interface TotalAmountsInput extends WizardCurrencyInput {
  /** Installments per move, each move's list in (move, maturity) order. */
  readonly installmentsByMove: readonly (readonly InstallmentRef[])[];
}

/**
 * _get_total_amounts_to_pay (account_payment_register.py:662-735): classifies
 * the installments of every move. Early payment discounts go to the default
 * and difference amounts. Payment-term overdue, before-date and first next
 * installments are common; a next installment after another next/overdue/
 * before-date one is only in the full amount; everything else is common. The
 * first installment mode is tracked across moves, with 'next' overriding an
 * earlier 'overdue'.
 */
export function getTotalAmountsToPay(input: TotalAmountsInput): TotalAmountsToPay {
  const common: InstallmentRef[] = [];
  const byDefault: InstallmentRef[] = [];
  const fullAmount: InstallmentRef[] = [];
  const forDifference: InstallmentRef[] = [];
  let epdApplied = false;
  let firstInstallmentMode: string | null = null;
  for (const installments of input.installmentsByMove) {
    let lastInstallmentMode: string | null = null;
    for (const installment of installments) {
      if (installment.type === 'early_payment_discount') {
        epdApplied = true;
        byDefault.push(installment);
        forDifference.push({
          ...installment,
          amountResidualCurrency: installment.lineAmountResidualCurrency,
          amountResidual: installment.lineAmountResidual,
        });
        continue;
      }
      if (
        installment.lineDisplayType === 'payment_term' &&
        ['overdue', 'next', 'before_date'].includes(installment.type)
      ) {
        if (installment.type === 'overdue' || installment.type === 'before_date') {
          common.push(installment);
          if (installment.type === 'before_date') {
            firstInstallmentMode = 'before_date';
          }
        } else if (installment.type === 'next') {
          if (
            lastInstallmentMode === 'next' ||
            lastInstallmentMode === 'overdue' ||
            lastInstallmentMode === 'before_date'
          ) {
            fullAmount.push(installment);
          } else if (!lastInstallmentMode) {
            common.push(installment);
            firstInstallmentMode = 'next';
          }
        }
        lastInstallmentMode = installment.type;
        firstInstallmentMode = firstInstallmentMode ?? lastInstallmentMode;
        continue;
      }
      common.push(installment);
    }
  }
  const convertedCommon = convertToWizardCurrency(common, input);
  const convertedByDefault = convertToWizardCurrency(byDefault, input);
  const convertedForDifference = convertToWizardCurrency(forDifference, input);
  const convertedFullAmount = convertToWizardCurrency(fullAmount, input);
  return {
    amountByDefault: Math.abs(convertedCommon + convertedByDefault),
    fullAmount: Math.abs(convertedCommon + convertedByDefault + convertedFullAmount),
    amountForDifference: Math.abs(convertedCommon + convertedForDifference),
    fullAmountForDifference: Math.abs(
      convertedCommon + convertedForDifference + convertedFullAmount,
    ),
    epdApplied,
    installmentMode: firstInstallmentMode,
    lineIds: [...new Set([...common, ...byDefault].map((installment) => installment.lineId))],
  };
}
