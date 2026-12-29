// Pure decisions of the Odoo 20 payment_adyen browser interaction.
// Source: odoo-old/addons/payment_adyen/static/src/interactions/payment_form.js.
// DOM, the Adyen SDK, assets, RPC and dialogs stay with the caller.

/** The Adyen component configuration per payment method (payment_form.js:117-151). */
export interface ComponentConfiguration {
  readonly showPayButton: boolean;
  readonly hasHolderName?: boolean;
  readonly holderNameRequired?: boolean;
  readonly brands?: readonly string[];
  readonly style?: { readonly disableMaxWidth: true };
  readonly blockPayPalCreditButton?: true;
  readonly blockPayPalPayLaterButton?: true;
}

export function adyenComponentConfiguration(paymentMethodCode: string): ComponentConfiguration {
  const configuration: ComponentConfiguration = { showPayButton: false };
  if (paymentMethodCode === 'card') {
    return {
      ...configuration,
      hasHolderName: true,
      holderNameRequired: true,
      // Forbid Bancontact cards in the card component.
      brands: ['mc', 'visa', 'amex', 'discover'],
    };
  }
  if (paymentMethodCode === 'paypal') {
    // PayPal requires the form to be submitted with its own button.
    return {
      ...configuration,
      style: { disableMaxWidth: true },
      showPayButton: true,
      blockPayPalCreditButton: true,
      blockPayPalPayLaterButton: true,
    };
  }
  return configuration;
}

/** PayPal hides Odoo's inputs because its own button submits (payment_form.js:54-56,137). */
export function shouldHideInputs(paymentMethodCode: string): boolean {
  return paymentMethodCode === 'paypal';
}

export interface InlineFormInput {
  readonly flow?: string | null;
  readonly hasComponent: boolean;
  readonly paymentMethodCode: string;
}

/** `_prepareInlineForm` (payment_form.js:31-164) for an Adyen provider. */
export interface InlineFormDecision {
  readonly instantiate: boolean;
  readonly setFlow: 'direct' | null;
  readonly hideInputs: boolean;
}

export function prepareInlineForm(input: InlineFormInput): InlineFormDecision {
  // Tokens have no component.
  if (input.flow === 'token') return { instantiate: false, setFlow: null, hideInputs: false };
  // Never re-instantiate an existing component, but still overwrite the flow.
  if (input.hasComponent) {
    return {
      instantiate: false,
      setFlow: 'direct',
      hideInputs: shouldHideInputs(input.paymentMethodCode),
    };
  }
  return {
    instantiate: true,
    setFlow: 'direct',
    hideInputs: shouldHideInputs(input.paymentMethodCode),
  };
}

export interface PaymentResponseLike {
  readonly resultCode?: string | null;
  readonly action?: { readonly type?: string | null } | null;
}

export type SubmitOutcome = 'processing-error' | 'reject' | 'resolve-hide-inputs' | 'resolve';

/** `_adyenOnSubmit` (payment_form.js:196-243): what to do with the response. */
export function classifySubmitOutcome(
  processingValuesState: string | null | undefined,
  paymentResponse: PaymentResponseLike,
): SubmitOutcome {
  if (processingValuesState === 'error') return 'processing-error';
  if (!paymentResponse.resultCode) return 'reject';
  // A non-redirect action means the inline form's inputs are the only ones used.
  if (paymentResponse.action && paymentResponse.action.type !== 'redirect') {
    return 'resolve-hide-inputs';
  }
  return 'resolve';
}

/** `_adyenOnPaymentResolved` (payment_form.js:264-266). */
export const PAYMENT_STATUS_URL = '/payment/status';
