// Pure port of the Jordan POS submission validations and send decision.
// Source: odoo-old/addons/l10n_jo_edi_pos/models/pos_order.py (Odoo 20 @
// 67611077d3ee):
//   _l10n_jo_edi_get_field_errors      :91-118
//   _l10n_jo_edi_get_validation_errors :120-122
//   _l10n_jo_edi_send                 :124-139
//   button_l10n_jo_edi_pos            :151-163
//
// Each function returns Odoo's English source messages, in Odoo's order. The
// caller owns the recordsets, the translation and the UI actions.

import { joValidationErrors } from '@odoo/addon-l10n-jo-edi';
import { floatCompare } from '@odoo/pkg-currency/float-round';

import type { JoPosLineRef, JoPosPaymentType } from './types';

/** JOD rounding, the precision of res.currency.compare_amounts (pos_order.py:104-106). */
const JOD_ROUNDING = 0.001;

export interface JoPosFieldErrorInput {
  readonly hasRefundedOrder: boolean;
  readonly refundedOrderState: string | null;
  readonly returnReason: string | null;
  readonly lines: readonly JoPosLineRef[];
  readonly paymentType: JoPosPaymentType | null;
  readonly hasPartner: boolean;
  /** amount_total converted to JOD; the conversion is the caller's. */
  readonly amountTotalJod: number;
  readonly taxPayerType: string | null;
}

/**
 * _l10n_jo_edi_get_field_errors (pos_order.py:91-118): the POS requirements of
 * the JoFotara portal, one message per defect and per line. A cash order above
 * 10,000 JOD (strictly, compared at JOD rounding) needs a customer, as does any
 * receivable order; negative price units are always refused, negative
 * quantities only outside a refund.
 */
export function joPosFieldErrors(input: JoPosFieldErrorInput): string[] {
  const errorMessages: string[] = [];
  if (input.hasRefundedOrder) {
    if (input.refundedOrderState !== 'sent' && input.refundedOrderState !== 'demo') {
      errorMessages.push(
        'Refunded order was not sent to JoFotara. Please submit the original order to JoFotara first and try again.',
      );
    }
    if (!input.returnReason) {
      errorMessages.push('Refund order must have a return reason');
    }
  }
  const hasNegativePrice = input.lines.some((line) => line.priceUnit < 0);
  const hasNegativeQuantity =
    !input.hasRefundedOrder && input.lines.some((line) => line.quantity < 0);
  if (hasNegativePrice || hasNegativeQuantity) {
    errorMessages.push(
      'Downpayments, global discounts, and negative lines are not supported at the moment. To revert this order, please go to Orders > Select the Order > Refund or create a Return from the backend by going to Orders > Select the Order > Return',
    );
  }
  if (!input.paymentType) {
    errorMessages.push(
      "Please select the payment methods that are consistent with the value set in 'JoFotara Cash'. If set, the payment method is Cash. If empty, then it is Receivable.",
    );
  } else {
    const amountTotalRequiresCustomer =
      floatCompare(input.amountTotalJod, 10_000, {
        precisionRounding: JOD_ROUNDING,
      }) === 1;
    if (!input.hasPartner && (input.paymentType === 'receivable' || amountTotalRequiresCustomer)) {
      errorMessages.push(
        'Customer is required on either Receivable or more than 10,000 JOD Cash Orders.',
      );
    }
  }
  for (const line of input.lines) {
    if (input.taxPayerType === 'income' && line.taxCount !== 0) {
      errorMessages.push(
        'No taxes are allowed on order lines for taxpayers unregistered in the sales tax',
      );
    } else if (input.taxPayerType === 'sales' && line.taxCount !== 1) {
      errorMessages.push(
        'One general tax per order line is expected for taxpayers registered in the sales tax',
      );
    } else if (input.taxPayerType === 'special' && line.taxCount !== 2) {
      errorMessages.push(
        'One special and one general tax per order line are expected for taxpayers registered in the special tax',
      );
    }
  }
  return errorMessages;
}

/**
 * _l10n_jo_edi_get_validation_errors (pos_order.py:120-122): the company
 * configuration errors (parent l10n_jo_edi) then the POS field errors.
 */
export function joPosValidationErrors(
  configErrors: readonly string[],
  fieldErrors: readonly string[],
): string[] {
  return joValidationErrors(configErrors, fieldErrors);
}

export type JoPosSendDecision =
  | {
      readonly outcome: 'error';
      readonly error: string;
      readonly state: 'to_send';
      readonly toInvoice: false;
    }
  | {
      readonly outcome: 'sent';
      readonly state: 'sent' | 'demo';
      readonly error: null;
      readonly message: string;
    };

/**
 * _l10n_jo_edi_send (pos_order.py:124-139): joined validation errors win over
 * the web-service error. An error sets the order back to To Send, stores the
 * message and disables invoicing; success marks it sent (or demo) and clears
 * the error. The loop over orders, the link and the chatter post stay out.
 */
export function joPosSendDecision(input: {
  readonly validationErrors: readonly string[];
  readonly submitError?: string | null;
  readonly demoMode: boolean;
}): JoPosSendDecision {
  const error = input.validationErrors.join('\n') || input.submitError;
  if (error) {
    return { outcome: 'error', error, state: 'to_send', toInvoice: false };
  }
  return {
    outcome: 'sent',
    state: input.demoMode ? 'demo' : 'sent',
    error: null,
    message: 'E-invoice (JoFotara) submitted successfully.',
  };
}

/** button_l10n_jo_edi_pos notification (pos_order.py:151-163): the danger client action of a send error. */
export function joPosErrorNotification(error: string): {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'danger';
    readonly message: string;
    readonly next: { readonly type: 'ir.actions.act_window_close' };
  };
} {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'danger',
      message: error,
      next: { type: 'ir.actions.act_window_close' },
    },
  };
}
