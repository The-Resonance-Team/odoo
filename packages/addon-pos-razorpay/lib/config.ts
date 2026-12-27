// Pure ports of Odoo 20 pos_razorpay payment-method/request configuration
// (odoo-old/addons/pos_razorpay/models/pos_payment_method.py and
// models/razorpay_pos_request.py, pinned 67611077d3ee).

import type {
  OpaqueId,
  RazorpayAllowedPaymentMode,
  RazorpayEndpoint,
  RazorpayPaymentMethodConfig,
} from './types';

export const RAZORPAY_PROVIDER = 'razorpay';
export const RAZORPAY_PROVIDER_LABEL = 'Razorpay';
export const RAZORPAY_INR_CURRENCY = 'INR';

export const RAZORPAY_DEMO_BASE_V2 = 'https://demo.ezetap.com/api/2.0/payment/';
export const RAZORPAY_PROD_BASE_V2 = 'https://www.ezetap.com/api/2.0/payment/';
export const RAZORPAY_DEMO_BASE_V3 = 'https://demo.ezetap.com/api/3.0/p2padapter/';
export const RAZORPAY_PROD_BASE_V3 = 'https://www.ezetap.com/api/3.0/p2padapter/';

export type TerminalProviderSelection = readonly [string, string];

/**
 * _get_terminal_provider_selection (pos_payment_method.py:18-19): append the
 * Razorpay provider to the inherited selection.
 */
export function addRazorpayProviderSelection(
  providers: readonly TerminalProviderSelection[],
): TerminalProviderSelection[] {
  return [...providers, [RAZORPAY_PROVIDER, RAZORPAY_PROVIDER_LABEL]];
}

/**
 * _check_razorpay_terminal (pos_payment_method.py:121-124): a Razorpay payment
 * method is only valid for INR company currency.
 */
export function isRazorpayCurrencyAllowed(currencyName: string): boolean {
  return currencyName === RAZORPAY_INR_CURRENCY;
}

export function checkRazorpayTerminalCurrency(
  records: readonly {
    readonly paymentProvider: string;
    readonly companyCurrencyName: string;
  }[],
): boolean {
  return !records.some(
    (record) =>
      record.paymentProvider === RAZORPAY_PROVIDER &&
      !isRazorpayCurrencyAllowed(record.companyCurrencyName),
  );
}

/**
 * _razorpay_get_endpoint (razorpay_pos_request.py:21-29): refund/void use the
 * v2 payment base; other endpoints use the v3 p2padapter base. Test mode uses
 * demo.ezetap.com, production uses www.ezetap.com.
 */
export function getRazorpayBaseUrl(endpoint: RazorpayEndpoint, testMode: boolean): string {
  if (endpoint === 'unified/refund' || endpoint === 'void') {
    return testMode ? RAZORPAY_DEMO_BASE_V2 : RAZORPAY_PROD_BASE_V2;
  }
  return testMode ? RAZORPAY_DEMO_BASE_V3 : RAZORPAY_PROD_BASE_V3;
}

export function getRazorpayEndpointUrl(endpoint: RazorpayEndpoint, testMode: boolean): string {
  return getRazorpayBaseUrl(endpoint, testMode) + endpoint;
}

/** _razorpay_get_request_parameters (razorpay_pos_request.py:63-67). */
export function buildRazorpayRequestParameters(config: {
  readonly razorpayUsername: string;
  readonly razorpayApiKey: string;
}): { readonly username: string; readonly appKey: string } {
  return {
    username: config.razorpayUsername,
    appKey: config.razorpayApiKey,
  };
}

/**
 * _razorpay_get_payment_request_body (razorpay_pos_request.py:52-61): builds the
 * push target for the device and, for payment requests, includes the allowed
 * payment mode uppercased. The base username/appKey parameters are always merged.
 */
export function buildRazorpayPaymentRequestBody(
  config: RazorpayPaymentMethodConfig,
  options: { readonly includePaymentMode: boolean },
): {
  readonly pushTo: { readonly deviceId: string };
  readonly mode?: string;
  readonly username: string;
  readonly appKey: string;
} {
  const body: {
    pushTo: { readonly deviceId: string };
    mode?: string;
    username: string;
    appKey: string;
  } = {
    pushTo: { deviceId: config.razorpayTid + '|ezetap_android' },
    ...buildRazorpayRequestParameters(config),
  };
  if (options.includePaymentMode) {
    body.mode = config.razorpayAllowedPaymentMode.toUpperCase();
  }
  return body;
}

/** Helpers for callers that need the Razorpay POS payment provider id shape. */
export function isRazorpayProvider(paymentProvider: string): boolean {
  return paymentProvider === RAZORPAY_PROVIDER;
}

export function isRazorpayPaymentModeAllowed(mode: string): mode is RazorpayAllowedPaymentMode {
  return mode === 'all' || mode === 'card' || mode === 'upi' || mode === 'bharatqr';
}

export function normalizeAllowedPaymentMode(
  mode: string | null | undefined,
): RazorpayAllowedPaymentMode {
  return isRazorpayPaymentModeAllowed(mode ?? '') ? (mode as RazorpayAllowedPaymentMode) : 'all';
}

export function razorpayDeviceId(tid: string): string {
  return tid + '|ezetap_android';
}

export type RazorpayConfigInput = {
  readonly razorpay_tid?: string | null;
  readonly razorpay_username?: string | null;
  readonly razorpay_api_key?: string | null;
  readonly razorpay_allowed_payment_modes?: string | null;
  readonly razorpay_test_mode?: boolean | null;
};

export function toRazorpayConfig(input: RazorpayConfigInput): RazorpayPaymentMethodConfig {
  return {
    razorpayTid: input.razorpay_tid ?? '',
    razorpayUsername: input.razorpay_username ?? '',
    razorpayApiKey: input.razorpay_api_key ?? '',
    razorpayAllowedPaymentMode: normalizeAllowedPaymentMode(input.razorpay_allowed_payment_modes),
    razorpayTestMode: Boolean(input.razorpay_test_mode),
  };
}

export type RazorpayPaymentLineRef = {
  readonly paymentMethodId: OpaqueId;
  readonly paymentProvider: string;
  readonly transactionId?: string | null;
  readonly razorpayP2pRequestId?: string | null;
  readonly amount: number;
};
