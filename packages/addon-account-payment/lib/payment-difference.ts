// Pure ports of the Odoo 20 payment-register payment-difference decisions.
// Source: odoo-old/addons/account/wizard/account_payment_register.py
//   _compute_show_payment_difference        :330-339
//   _compute_payment_difference            :870-882
//   _compute_writeoff_is_exchange_account  :884-896
//   _compute_payment_difference_handling   :898-904
//
// The functions decide field values; currency records and accounts are the
// caller's values.

// ---------------------------------------------------------------------------
// _compute_show_payment_difference (account_payment_register.py:330-339)
// ---------------------------------------------------------------------------

export interface ShowPaymentDifferenceInput {
  readonly paymentDifference: number;
  readonly earlyPaymentDiscountMode: boolean;
  readonly canEditWizard: boolean;
  readonly canGroupPayments: boolean;
  readonly groupPayment: boolean;
  readonly hasPaymentAccount: boolean;
}

/**
 * _compute_show_payment_difference (account_payment_register.py:330-339): the
 * difference section shows for a non-zero difference outside early payment
 * discount mode, on an editable wizard that either cannot group or groups, and
 * with a payment account on the method line.
 */
export function computeShowPaymentDifference(input: ShowPaymentDifferenceInput): boolean {
  return (
    input.paymentDifference !== 0.0 &&
    !input.earlyPaymentDiscountMode &&
    input.canEditWizard &&
    (!input.canGroupPayments || input.groupPayment) &&
    input.hasPaymentAccount
  );
}

// ---------------------------------------------------------------------------
// _compute_payment_difference (account_payment_register.py:870-882)
// ---------------------------------------------------------------------------

export interface PaymentDifferenceInput {
  /** The payment date; null when unset. */
  readonly paymentDate: string | null;
  readonly installmentsMode: 'next' | 'overdue' | 'before_date' | 'full' | null;
  readonly amountForDifference: number;
  readonly fullAmountForDifference: number;
  readonly amount: number;
}

/**
 * _compute_payment_difference (account_payment_register.py:870-882): no
 * payment date gives 0; the full installments mode uses the full amount for
 * difference, every other mode (including none) the default amount for
 * difference; both are minus the entered amount.
 */
export function computePaymentDifference(input: PaymentDifferenceInput): number {
  if (!input.paymentDate) {
    return 0.0;
  }
  if (input.installmentsMode === 'full') {
    return input.fullAmountForDifference - input.amount;
  }
  return input.amountForDifference - input.amount;
}

// ---------------------------------------------------------------------------
// _compute_payment_difference_handling (account_payment_register.py:898-904)
// ---------------------------------------------------------------------------

/**
 * _compute_payment_difference_handling (account_payment_register.py:898-904):
 * an editable wizard reconciles in early payment discount mode and keeps the
 * difference open otherwise; a non-editable wizard has no handling.
 */
export function computePaymentDifferenceHandling(
  canEditWizard: boolean,
  earlyPaymentDiscountMode: boolean,
): 'reconcile' | 'open' | null {
  if (!canEditWizard) {
    return null;
  }
  return earlyPaymentDiscountMode ? 'reconcile' : 'open';
}

// ---------------------------------------------------------------------------
// _compute_writeoff_is_exchange_account (account_payment_register.py:884-896)
// ---------------------------------------------------------------------------

export interface WriteoffExchangeInput {
  readonly canEditWizard: boolean;
  readonly paymentDifferenceHandling: 'reconcile' | 'open' | null;
  readonly currencyId: bigint | null;
  readonly sourceCurrencyId: bigint | null;
  readonly writeoffAccountId: bigint | null;
  readonly expenseCurrencyExchangeAccountId: bigint | null;
  readonly incomeCurrencyExchangeAccountId: bigint | null;
}

/**
 * _compute_writeoff_is_exchange_account (account_payment_register.py:884-896):
 * the writeoff account is an exchange account when the wizard is editable,
 * reconciles, pays in a currency other than the source one, and the selected
 * account is the company's expense or income currency exchange account.
 */
export function computeWriteoffIsExchangeAccount(input: WriteoffExchangeInput): boolean {
  const accountId = input.writeoffAccountId;
  return (
    input.canEditWizard &&
    input.paymentDifferenceHandling === 'reconcile' &&
    input.currencyId !== input.sourceCurrencyId &&
    accountId != null &&
    (accountId === input.expenseCurrencyExchangeAccountId ||
      accountId === input.incomeCurrencyExchangeAccountId)
  );
}
