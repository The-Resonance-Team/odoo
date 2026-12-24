// Pure decisions of payment_razorpay's payment form interaction.
// Source: addons/payment_razorpay/static/src/interactions/payment_form.js:25-85
// (Odoo 20 @ 67611077d3ee). Loading the Razorpay SDK, opening the modal and
// navigating the browser stay with the caller.

/**
 * `_prepareInlineForm` (payment_form.js:25-39): the flow to set for Razorpay.
 * Null means delegate to the base form, and 'token' is kept unchanged.
 */
export function inlineFormFlow(providerCode: string, flow: string): 'direct' | 'token' | null {
  if (providerCode !== 'razorpay') return null;
  if (flow === 'token') return 'token';
  return 'direct';
}

export interface RazorpayHandlerResponse {
  readonly razorpay_payment_id?: string;
  readonly razorpay_order_id?: string;
  readonly razorpay_signature?: string;
}

/** The final-state test in the Razorpay handler (payment_form.js:79-88). */
export function isFinalPaymentResponse(response: RazorpayHandlerResponse): boolean {
  return Boolean(
    response.razorpay_payment_id && response.razorpay_order_id && response.razorpay_signature,
  );
}

export interface RazorpayProcessingValues {
  readonly razorpay_public_token?: string | null;
  readonly razorpay_key_id?: string | null;
  readonly razorpay_customer_id?: string | null;
  readonly razorpay_order_id?: string | null;
  readonly reference?: string | null;
  readonly is_tokenize_request?: boolean;
  readonly [key: string]: unknown;
}

export interface RazorpayOptionsHandlers {
  readonly onFinalPayment: (response: RazorpayHandlerResponse) => void;
  readonly onDismiss: () => void;
}

/**
 * `_prepareRazorpayOptions` (payment_form.js:61-101): the processing values
 * plus the SDK keys, a recurring flag and the handler that only acts on a final
 * payment response.
 */
export function prepareRazorpayOptions(
  processingValues: RazorpayProcessingValues,
  handlers: RazorpayOptionsHandlers,
): Record<string, unknown> {
  return {
    ...processingValues,
    key: processingValues.razorpay_public_token || processingValues.razorpay_key_id,
    customer_id: processingValues.razorpay_customer_id,
    order_id: processingValues.razorpay_order_id,
    description: processingValues.reference,
    recurring: processingValues.is_tokenize_request ? '1' : '0',
    handler: (response: RazorpayHandlerResponse) => {
      if (isFinalPaymentResponse(response)) handlers.onFinalPayment(response);
    },
    modal: { ondismiss: handlers.onDismiss },
  };
}
