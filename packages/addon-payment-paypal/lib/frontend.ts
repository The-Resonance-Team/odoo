// Pure port of the PayPal JavaScript helpers (Odoo 20 @ 67611077d3ee):
// static/src/interactions/payment_form.js and payment_button.js. DOM,
// the PayPal SDK objects and RPC calls stay with the caller.
import { extractUrlParams } from './urls';

/** Payment methods the PayPal SDK renders buttons for. */
export const PAYPAL_SDK_METHODS: readonly string[] = ['venmo', 'paypal_paylater', 'card'];

export interface PaypalSdkParamsInput {
  readonly clientId: string | null;
  readonly currencyCode: string | null;
  readonly countryCode: string | null;
}

/**
 * The PayPal SDK URL `_prepareInlineForm` builds. URLSearchParams percent-
 * encodes commas as Odoo's browser does. Absent JSON values are null here
 * where Odoo sends false; the ledger records the difference.
 */
export function buildPaypalSdkUrl(input: PaypalSdkParamsInput): string {
  // URLSearchParams is not in the ES-only lib; its encoding for these values
  // (comma -> %2C, space -> +) is reproduced by hand.
  const params: Record<string, string> = {
    'client-id': input.clientId ?? '',
    components: 'buttons,card-fields,payment-fields,funding-eligibility',
    'buyer-country': input.countryCode ?? '',
    currency: input.currencyCode ?? '',
    'enable-funding': 'paylater,venmo',
    intent: 'capture',
  };
  const query = Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return `https://www.paypal.com/sdk/js?${query}`;
}

export interface PaypalMethodConfig {
  readonly fundingSource: 'paylater' | 'venmo';
  readonly label: string;
  readonly color: string;
}

/** The `METHOD_CONFIG` entry for a payment method code, if any. */
export function getMethodConfig(paymentMethodCode: string): PaypalMethodConfig | null {
  if (paymentMethodCode === 'paypal_paylater') {
    return { fundingSource: 'paylater', label: 'pay', color: 'gold' };
  }
  if (paymentMethodCode === 'venmo') {
    return { fundingSource: 'venmo', label: 'paypal', color: 'blue' };
  }
  return null;
}

export interface PaypalInlineFormPlan {
  readonly usesSdk: boolean;
  /** The flow the SDK form sets, or null to leave the flow untouched. */
  readonly flow: 'direct' | null;
  readonly hideInputs: boolean;
  readonly showLoading: boolean;
  readonly hideButtonContainer: boolean;
}

/**
 * `_prepareInlineForm` decisions: methods the SDK does not handle fall back to
 * the redirect flow with the button containers hidden; card renders fields
 * with the submit button visible; wallet methods hide the inputs and show the
 * loading indicator while the buttons render.
 */
export function getInlineFormPlan(paymentMethodCode: string): PaypalInlineFormPlan {
  if (!PAYPAL_SDK_METHODS.includes(paymentMethodCode)) {
    return {
      usesSdk: false,
      flow: null,
      hideInputs: false,
      showLoading: false,
      hideButtonContainer: true,
    };
  }
  const isCard = paymentMethodCode === 'card';
  return {
    usesSdk: true,
    flow: 'direct',
    hideInputs: !isCard,
    showLoading: !isCard,
    hideButtonContainer: isCard,
  };
}

export interface PaypalButtonVisibilityAction {
  readonly id: string;
  readonly action: 'add' | 'remove';
}

/**
 * `_setEnabled`/`_disable` in payment_button.js: toggles the `d-none` class on
 * the enabled and disabled PayPal button sets.
 */
export function getButtonVisibilityActions(
  buttonIds: readonly string[],
  enabled: boolean,
): PaypalButtonVisibilityAction[] {
  return buttonIds.map((id) => {
    const prefix = enabled ? 'o_paypal_disabled_button' : 'o_paypal_enabled_button';
    return { id, action: id.startsWith(prefix) ? 'add' : 'remove' };
  });
}

/** `_hide`/`_show` are skipped for PayPal buttons: only other providers get them. */
export function shouldApplyGenericButtonVisibility(isPaypal: boolean): boolean {
  return !isPaypal;
}

/** The attribution id `_paypalLoadSDK` sets on the loaded script tags. */
export const PAYPAL_SDK_PARTNER_ATTRIBUTION_ID = 'ODOO_SP_DIRECT';

/** The query parameters of a payer-action URL, as the redirect form needs them. */
export function getPayerActionUrlParams(payerActionUrl: string): Record<string, string> {
  return extractUrlParams(payerActionUrl);
}
