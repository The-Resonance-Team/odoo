// Odoo 20 source: odoo-old/addons/pos_adyen/models/pos_order.py

export interface AdyenCapturePaymentLine {
  readonly id: number | string;
  readonly paymentProvider?: string | null;
}

/**
 * action_pos_order_paid(): when set_tip_after_payment is false, capture all
 * payment lines whose payment method provider is 'adyen'.
 */
export function selectAdyenPaymentsToCapture(input: {
  readonly setTipAfterPayment: boolean;
  readonly paymentLines: readonly AdyenCapturePaymentLine[];
}): AdyenCapturePaymentLine[] {
  if (input.setTipAfterPayment) return [];
  return input.paymentLines.filter((line) => line.paymentProvider === 'adyen');
}
