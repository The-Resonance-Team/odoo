// Pure ports of the account_payment account.move computes of Odoo 20.
// Source: odoo-old/addons/account_payment/models/account_move.py
//   _compute_authorized_transaction_ids    :30-35
//   _compute_transaction_count             :37-40
//   _compute_amount_paid                   :42-51
//   _has_to_be_paid                        :53-70
//   _get_online_payment_error              :72-97
//   _get_default_payment_link_values     :131-163
//
// The functions decide values; portal, barcode, transaction actions and the
// search of installments are the caller's or out of scope.

export interface MoveTransactionRef {
  readonly id: bigint;
  readonly state: string;
  readonly providerCode: string;
  readonly amount: number;
}

/** _compute_authorized_transaction_ids (account_move.py:30-35). */
export function computeAuthorizedTransactionIds(
  transactions: readonly MoveTransactionRef[],
): readonly bigint[] {
  return transactions
    .filter((transaction) => transaction.state === 'authorized')
    .map((transaction) => transaction.id);
}

/** _compute_transaction_count (account_move.py:37-40). */
export function computeTransactionCount(transactions: readonly MoveTransactionRef[]): number {
  return transactions.length;
}

/**
 * _compute_amount_paid (account_move.py:42-51): the sum of the amounts of the
 * authorized and done transactions.
 */
export function computeAmountPaid(transactions: readonly MoveTransactionRef[]): number {
  return transactions
    .filter((transaction) => transaction.state === 'authorized' || transaction.state === 'done')
    .reduce((total, transaction) => total + transaction.amount, 0);
}

// ---------------------------------------------------------------------------
// _has_to_be_paid (account_move.py:53-70)
// ---------------------------------------------------------------------------

export interface MovePaymentInput {
  readonly transactions: readonly MoveTransactionRef[];
  /** `account_payment.enable_portal_payment`. */
  readonly enabledFeature: boolean;
  readonly amountResidual: number;
  readonly moveState: string;
  readonly paymentState: string;
  /** `currency_id.is_zero(amount_residual)`. */
  readonly isAmountResidualZero: boolean;
  readonly amountTotal: number;
  readonly moveType: string;
}

const isPendingTransaction = (transaction: MoveTransactionRef): boolean =>
  (transaction.state === 'pending' || transaction.state === 'authorized') &&
  transaction.providerCode !== 'none' &&
  transaction.providerCode !== 'custom';

/**
 * _has_to_be_paid (account_move.py:53-70): the portal payment feature is on,
 * the move is a posted outgoing invoice not fully paid in a payable state,
 * has a total, and no transaction is pending or authorized on a real
 * provider. A non-zero residual, including a negative one, is truthy as in
 * Python.
 */
export function hasToBePaid(input: MovePaymentInput): boolean {
  const transactions = input.transactions.filter((transaction) =>
    ['pending', 'authorized', 'done'].includes(transaction.state),
  );
  const pendingTransactions = transactions.some(isPendingTransaction);
  return (
    input.enabledFeature &&
    (input.amountResidual !== 0 || transactions.length === 0) &&
    input.moveState === 'posted' &&
    ['not_paid', 'in_payment', 'partial'].includes(input.paymentState) &&
    !input.isAmountResidualZero &&
    input.amountTotal !== 0 &&
    input.moveType === 'out_invoice' &&
    !pendingTransactions
  );
}

// ---------------------------------------------------------------------------
// _get_online_payment_error (account_move.py:72-97)
// ---------------------------------------------------------------------------

export type OnlinePaymentErrorCode =
  | 'feature_disabled'
  | 'no_amount_to_pay'
  | 'not_posted'
  | 'already_paid'
  | 'not_out_invoice'
  | 'pending_transactions';

/**
 * _get_online_payment_error (account_move.py:72-97): the reasons the online
 * payment link is refused, in Odoo order, joined by newlines in the message:
 * feature off; transactions exist or nothing is left to pay; not posted;
 * already paid (zero residual); not an outgoing invoice; pending
 * transactions.
 */
export function getOnlinePaymentErrorCodes(input: MovePaymentInput): OnlinePaymentErrorCode[] {
  const transactions = input.transactions.filter((transaction) =>
    ['pending', 'authorized', 'done'].includes(transaction.state),
  );
  const pendingTransactions = transactions.some(isPendingTransaction);
  const errors: OnlinePaymentErrorCode[] = [];
  if (!input.enabledFeature) {
    errors.push('feature_disabled');
  }
  if (transactions.length > 0 || input.isAmountResidualZero) {
    errors.push('no_amount_to_pay');
  }
  if (input.moveState !== 'posted') {
    errors.push('not_posted');
  }
  if (input.isAmountResidualZero) {
    errors.push('already_paid');
  }
  if (input.moveType !== 'out_invoice') {
    errors.push('not_out_invoice');
  }
  if (pendingTransactions) {
    errors.push('pending_transactions');
  }
  return errors;
}

// ---------------------------------------------------------------------------
// _get_default_payment_link_values (account_move.py:131-163)
// ---------------------------------------------------------------------------

export interface OpenInstallmentInput {
  readonly type: string;
  readonly number: number;
  /** `amount_residual_currency_unsigned`. */
  readonly amountResidualCurrencyUnsigned: number;
  /** `date_maturity`; null when unset. */
  readonly dateMaturity: string | null;
}

export interface NextPaymentValues {
  readonly amountDue: number | null;
  readonly installmentState: string | null;
  readonly nextAmountToPay: number | null;
  readonly notReconciledInstallments?: readonly OpenInstallmentInput[];
  readonly discountDate?: string | null;
}

export interface OpenInstallment {
  readonly type: string;
  readonly number: number;
  readonly amount: number;
  /** `format_date(env, date_maturity)`. */
  readonly dateMaturity: string | null;
}

export interface DefaultPaymentLinkValues {
  readonly currencyId: bigint | null;
  readonly partnerId: bigint | null;
  readonly openInstallments: readonly OpenInstallment[];
  readonly amount: number | null;
  readonly invoiceAmountDue: number | null;
  readonly hasEligibleEpd?: boolean;
  readonly discountDate?: string | null;
}

export interface DefaultPaymentLinkInput {
  readonly nextPaymentValues: NextPaymentValues;
  readonly currencyId: bigint | null;
  readonly partnerId: bigint | null;
  /** `format_date(env, date)`; identity when omitted. */
  readonly formatDate?: (date: string | null) => string | null;
}

/**
 * _get_default_payment_link_values (account_move.py:131-163): with the next or
 * overdue installment the open installments carry their type, number,
 * unsigned residual amount and formatted maturity; with an early payment
 * discount the amount due becomes the next amount to pay and the discount
 * information is added. The amount is always the next amount to pay.
 */
export function computeDefaultPaymentLinkValues(
  input: DefaultPaymentLinkInput,
): DefaultPaymentLinkValues {
  const next = input.nextPaymentValues;
  const formatDate = input.formatDate ?? ((date: string | null) => date);
  let amountDue = next.amountDue;
  const openInstallments: OpenInstallment[] = [];
  let hasEligibleEpd: boolean | undefined;
  let discountDate: string | null | undefined;
  if (next.installmentState === 'next' || next.installmentState === 'overdue') {
    for (const installment of next.notReconciledInstallments ?? []) {
      openInstallments.push({
        type: installment.type,
        number: installment.number,
        amount: installment.amountResidualCurrencyUnsigned,
        dateMaturity: formatDate(installment.dateMaturity),
      });
    }
  } else if (next.installmentState === 'epd') {
    amountDue = next.nextAmountToPay;
    hasEligibleEpd = true;
    discountDate = next.discountDate;
  }
  return {
    currencyId: input.currencyId,
    partnerId: input.partnerId,
    openInstallments,
    amount: next.nextAmountToPay,
    invoiceAmountDue: amountDue,
    ...(hasEligibleEpd ? { hasEligibleEpd, discountDate } : {}),
  };
}
