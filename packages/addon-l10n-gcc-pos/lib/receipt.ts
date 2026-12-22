import { isGccCountry } from './countries';

/**
 * One `pos.payment` row as the receipt code reads it: the payment method type
 * and the signed amount.
 */
export interface PosPaymentLine {
  /** `paymentline.payment_method_id.type`; `'pay_later'` is the customer account. */
  readonly paymentMethodType: string | null | undefined;
  /** `paymentline.amount`, the signed payment amount. */
  readonly amount: number;
}

/** Inputs of the receipt condition builder. */
export interface GccReceiptConditionsInput {
  /** `company_id.country_id.code` of the receipt company. */
  readonly companyCountryCode: string | null | undefined;
  /** `config_id.l10n_gcc_dual_language_receipt` (the "GCC Formatted Receipts" setting). */
  readonly dualLanguageReceipt: boolean;
  /** `len(order.lines)`, the number of product lines. */
  readonly lineCount: number;
  /** `order.payment_ids`. */
  readonly payments: readonly PosPaymentLine[];
}

/** The three conditions `l10n_gcc_pos` adds to the receipt data. */
export interface GccReceiptConditions {
  /** Company country is one of the six GCC codes. */
  readonly gcc_country: boolean;
  /** The POS config asked for dual-language (Arabic) receipts. */
  readonly l10n_gcc_dual_language_receipt: boolean;
  /** The order settles a customer account (see {@link receiptConditions}). */
  readonly l10n_gcc_is_settlement: boolean;
}

/** Inputs of the client-side settlement check. */
export interface SettlementInput {
  /** `order.isEmpty()`, i.e. `order.lines.length === 0`. */
  readonly isEmpty: boolean;
  /** `order.payment_ids`. */
  readonly payments: readonly PosPaymentLine[];
}

/**
 * A payment line settles an account when it is a `pay_later` line with a
 * negative amount, the predicate both Odoo copies share
 * (`l10n_gcc_pos/receipt/pos_order_receipt.py:14-15`,
 * `l10n_gcc_pos/static/src/app/models/pos_order.js:19-22`).
 */
function hasNegativePayLaterPayment(payments: readonly PosPaymentLine[]): boolean {
  return payments.some(
    (payment) => payment.paymentMethodType === 'pay_later' && payment.amount < 0,
  );
}

/**
 * Mirror of the Python receipt override
 * (`l10n_gcc_pos/receipt/pos_order_receipt.py:9-17`), which adds three keys to
 * `order_receipt_generate_data`'s conditions. The base conditions and the
 * `super()` data are the base module's responsibility and are not rebuilt
 * here.
 *
 * `l10n_gcc_is_settlement` is true when the order has no lines **or** when any
 * `pay_later` payment is negative (`pos_order_receipt.py:13-16`). The JS copy
 * (`static/src/app/models/pos_order.js:16-24`) combines the same two facts
 * with **and** instead, so an empty order with no negative `pay_later` payment
 * is a settlement on the server but not in the client: see
 * {@link isSettlement}.
 */
export function receiptConditions(input: GccReceiptConditionsInput): GccReceiptConditions {
  return {
    gcc_country: isGccCountry(input.companyCountryCode),
    l10n_gcc_dual_language_receipt: input.dualLanguageReceipt,
    l10n_gcc_is_settlement: input.lineCount === 0 || hasNegativePayLaterPayment(input.payments),
  };
}

/**
 * Mirror of `PosOrder.isSettlement`
 * (`l10n_gcc_pos/static/src/app/models/pos_order.js:8-24`): the order is empty
 * **and** has a negative `pay_later` payment.
 *
 * This differs from the Python condition in {@link receiptConditions}, which
 * uses **or** (`pos_order_receipt.py:13-16`): Odoo 20's client and server
 * disagree for an empty order without a negative `pay_later` payment. Both
 * are ported as written rather than reconciled.
 */
export function isSettlement(input: SettlementInput): boolean {
  return input.isEmpty && hasNegativePayLaterPayment(input.payments);
}
