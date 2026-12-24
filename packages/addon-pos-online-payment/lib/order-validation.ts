// Pure port of the decisions in
// pos_online_payment/static/src/app/utils/order_payment_validation.js.
// The dialogs, the RPC, the QR popup and the navigation stay with the caller.

import { isCurrencyZero } from '@odoo/pkg-currency';

import { paymentsRequireCustomer } from './pos-models';

import type { PosPaymentLineLike } from './pos-models';

export interface ValidationPaymentLine extends PosPaymentLineLike {
  paymentMethodName: string;
  amount: number;
  status?: string | null;
}

/** `getRemainingOnlinePaymentLines` (`order_payment_validation.js:10-14`). */
export function getRemainingOnlinePaymentLines(
  paymentLines: readonly ValidationPaymentLine[],
): ValidationPaymentLine[] {
  return paymentLines.filter(
    (line) => line.paymentMethodType === 'online' && line.status !== 'done',
  );
}

export type RemainingOnlinePaymentCheck =
  | { ok: true }
  | {
      ok: false;
      reason: 'negative_amount';
      paymentMethodName: string;
      amount: number;
    }
  | {
      ok: false;
      reason: 'amount_mismatch';
      remainingAmount: number;
      unpaidAmount: number;
    };

/**
 * `checkRemainingOnlinePaymentLines` (`order_payment_validation.js:15-47`): no
 * remaining online line may be non-positive and their total must be the unpaid
 * amount, both at the currency rounding. The dialog texts are separate.
 */
export function checkRemainingOnlinePaymentLines(
  paymentLines: readonly ValidationPaymentLine[],
  unpaidAmount: number,
  rounding: number,
): RemainingOnlinePaymentCheck {
  let remainingAmount = 0;
  for (const line of getRemainingOnlinePaymentLines(paymentLines)) {
    if (line.amount <= 0) {
      return {
        ok: false,
        reason: 'negative_amount',
        paymentMethodName: line.paymentMethodName,
        amount: line.amount,
      };
    }
    remainingAmount += line.amount;
  }
  if (!isCurrencyZero(unpaidAmount - remainingAmount, rounding)) {
    return { ok: false, reason: 'amount_mismatch', remainingAmount, unpaidAmount };
  }
  return { ok: true };
}

export const INVALID_ONLINE_PAYMENT_TITLE = 'Invalid online payment';
export const INVALID_ONLINE_PAYMENTS_TITLE = 'Invalid online payments';

export function invalidOnlinePaymentBody(
  paymentMethodName: string,
  formattedAmount: string,
): string {
  return `Online payments cannot have a negative amount (${paymentMethodName}: ${formattedAmount}).`;
}

export function invalidOnlinePaymentsBody(
  formattedRemainingAmount: string,
  formattedUnpaidAmount: string,
): string {
  return `The total amount of remaining online payments to execute (${formattedRemainingAmount}) doesn't correspond to the remaining unpaid amount of the order (${formattedUnpaidAmount}).`;
}

/**
 * The customer requirement of `isOrderValid`
 * (`order_payment_validation.js:86-96`): an online payment that requires a
 * customer needs a partner with an email address.
 */
export function onlinePaymentsRequireCustomerEmail(
  onlinePaymentLines: readonly ValidationPaymentLine[],
  partnerEmail: string | null | undefined,
): boolean {
  return paymentsRequireCustomer(onlinePaymentLines) && !partnerEmail;
}

export type AfterPaidOrderSavedDecision =
  | { kind: 'dialog'; dialog: 'server_error' | 'order_saving_issue'; markOrderPaid?: false }
  | {
      kind: 'dialog';
      dialog: 'invoice_not_generated';
      markOrderPaid: true;
      openCashbox: boolean;
    }
  | {
      kind: 'ok';
      markOrderPaid: true;
      openCashbox: boolean;
      downloadAccountMoveId: number | null;
    };

/**
 * The decisions of `afterPaidOrderSavedOnServer`
 * (`order_payment_validation.js:193-260`): the saved order must exist and be
 * the current one; then the cash drawer and the invoice download follow the
 * normal flow.
 */
export function decideAfterPaidOrderSaved(input: {
  orderJSON: readonly { id: number; account_move?: number | null }[] | null | undefined;
  orderId: number;
  isInvoiceRequested: boolean;
  isPaidWithCash: boolean;
  hasChange: boolean;
  canOpenCashdrawer: boolean;
}): AfterPaidOrderSavedDecision {
  if (!input.orderJSON) return { kind: 'dialog', dialog: 'server_error' };
  if (input.orderJSON.length === 0 || input.orderJSON[0].id !== input.orderId) {
    return { kind: 'dialog', dialog: 'order_saving_issue' };
  }

  const openCashbox = (input.isPaidWithCash || input.hasChange) && input.canOpenCashdrawer;
  if (input.isInvoiceRequested) {
    const accountMoveId = input.orderJSON[0].account_move;
    if (!accountMoveId) {
      // The order is already marked paid at this point in Odoo.
      return { kind: 'dialog', dialog: 'invoice_not_generated', markOrderPaid: true, openCashbox };
    }
    return { kind: 'ok', markOrderPaid: true, openCashbox, downloadAccountMoveId: accountMoveId };
  }
  return { kind: 'ok', markOrderPaid: true, openCashbox, downloadAccountMoveId: null };
}
