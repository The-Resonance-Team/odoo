// Pure helpers of the Authorize.Net Accept.js payment form JavaScript.
// Source: odoo-old/addons/payment_authorize/static/src/interactions/payment_form.js
//   _prepareInlineForm :30-78
//   _initiatePaymentFlow :79-107
//   _authorizeHandleResponse :137-163
//   _authorizeGetInlineFormInputs :175-200
//   _authorizeGetPaymentDetails :202-225
// The DOM, the SDK loading, the RPC and the dialogs stay in the caller.

import { asArray, asObject, type JsonObject } from './api';
import { PAYMENT_REQUEST_ROUTE } from './config';

/** The Accept.js SDK URLs selected by the provider mode (:54-58). */
export const ACCEPT_JS_URLS = {
  live: 'https://js.authorize.net/v1/Accept.js',
  test: 'https://jstest.authorize.net/v1/Accept.js',
} as const;

/** `_prepareInlineForm` (:54-58): the SDK URL depends on the provider mode. */
export function acceptJsUrl(isLive: boolean): string {
  return isLive ? ACCEPT_JS_URLS.live : ACCEPT_JS_URLS.test;
}

/** What `_prepareInlineForm` decides (:30-78); the DOM work is the caller's. */
export interface InlineFormPlan {
  readonly flow: 'direct' | 'token';
  readonly loadSdk: boolean;
  readonly reloadSdk: boolean;
  readonly extractValues: boolean;
}

/**
 * `_prepareInlineForm` (:30-78): a token flow shows no form; cached values keep
 * the direct flow and only reload the SDK; otherwise the values are extracted
 * and the SDK loaded.
 */
export function planInlineForm(input: {
  readonly flow: string;
  readonly cached: boolean;
}): InlineFormPlan {
  if (input.flow === 'token') {
    return { flow: 'token', loadSdk: false, reloadSdk: false, extractValues: false };
  }
  if (input.cached) {
    return { flow: 'direct', loadSdk: true, reloadSdk: true, extractValues: false };
  }
  return { flow: 'direct', loadSdk: true, reloadSdk: false, extractValues: true };
}

/** `_initiatePaymentFlow` (:79-107): the inline inputs are checked before paying. */
export function requiresInlineValidation(providerCode: string, flow: string): boolean {
  return providerCode === 'authorize' && flow !== 'token';
}

/** The card inline inputs (:175-200). */
export const CARD_INLINE_INPUTS = ['card', 'month', 'year', 'code'] as const;

/** The bank inline inputs (:175-200). */
export const BANK_INLINE_INPUTS = [
  'accountName',
  'accountNumber',
  'abaNumber',
  'accountType',
] as const;

export type InlineInputName =
  | (typeof CARD_INLINE_INPUTS)[number]
  | (typeof BANK_INLINE_INPUTS)[number];

/** `_authorizeGetInlineFormInputs` (:175-200): the inputs read per method type. */
export function inlineFormInputNames(paymentMethodCode: string): readonly InlineInputName[] {
  return paymentMethodCode === 'card' ? CARD_INLINE_INPUTS : BANK_INLINE_INPUTS;
}

/** The values read from the inline form inputs. */
export type AcceptInputValues = Partial<Record<InlineInputName, string>>;

/**
 * `_authorizeGetPaymentDetails` (:202-225): card data with the spaces removed
 * from the card number, or bank data with the account name capped at 22.
 */
export function acceptPaymentDetails(
  paymentMethodCode: string,
  inputs: AcceptInputValues,
): JsonObject {
  if (paymentMethodCode === 'card') {
    return {
      cardData: {
        cardNumber: (inputs.card ?? '').replace(/ /g, ''),
        month: inputs.month ?? '',
        year: inputs.year ?? '',
        cardCode: inputs.code ?? '',
      },
    };
  }
  return {
    bankData: {
      nameOnAccount: (inputs.accountName ?? '').substring(0, 22),
      accountNumber: inputs.accountNumber ?? '',
      routingNumber: inputs.abaNumber ?? '',
      accountType: inputs.accountType ?? '',
    },
  };
}

/** `_processDirectFlow` (:108-136): the Accept.dispatchData secure payload. */
export function acceptDispatchData(
  auth: { readonly loginId: string; readonly clientKey: string },
  paymentMethodCode: string,
  inputs: AcceptInputValues,
): JsonObject {
  return {
    authData: { apiLoginID: auth.loginId, clientKey: auth.clientKey },
    ...acceptPaymentDetails(paymentMethodCode, inputs),
  };
}

/** `_authorizeHandleResponse` error text (:137-163): one line per message. */
export function formatAcceptJsErrors(
  messages: readonly { readonly code?: string | number; readonly text?: string }[],
): string {
  return messages.map((message) => `${message.code}: ${message.text}\n`).join('');
}

/** The processing values the payment RPC sends (:143-157). */
export interface PaymentProcessingValues {
  readonly reference: string;
  readonly partnerId: number;
  readonly accessToken: string;
}

/** `_authorizeHandleResponse` (:137-163) as a plan. */
export type AcceptResponsePlan =
  | { readonly action: 'error'; readonly title: string; readonly message: string }
  | { readonly action: 'payment'; readonly route: string; readonly payload: JsonObject };

/**
 * `_authorizeHandleResponse` (:137-163): an Accept.js error shows a dialog;
 * otherwise the opaque data and the processing values are sent to the payment
 * controller.
 */
export function planAcceptResponse(
  response: JsonObject,
  processingValues: PaymentProcessingValues,
): AcceptResponsePlan {
  const messages = asObject(response.messages);
  if (messages?.resultCode === 'Error') {
    return {
      action: 'error',
      title: 'Payment processing failed',
      message: formatAcceptJsErrors(
        asArray(messages.message).map((message) => asObject(message) ?? {}),
      ),
    };
  }
  return {
    action: 'payment',
    route: PAYMENT_REQUEST_ROUTE,
    payload: {
      reference: processingValues.reference,
      partner_id: processingValues.partnerId,
      opaque_data: response.opaqueData ?? null,
      access_token: processingValues.accessToken,
    },
  };
}
