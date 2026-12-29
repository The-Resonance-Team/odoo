// Token charge payloads of Xendit payment transactions.
// Source: odoo-old/addons/payment_xendit/models/payment_transaction.py:232-340
// (pinned 67611077d3ee).
//
// The API calls and the recorded responses are the caller's; these functions build plain values.

import { V3_TOKEN_ID_PREFIX } from './const';
import { getRoundedAmount } from './rounding';
import { urlEncode } from './urls';

export interface TokenChargePayloadInput {
  readonly reference: string;
  readonly tokenRef: string;
  readonly paymentMethodCode: string;
  readonly currencyName: string;
  readonly currencyDecimalPlaces: number;
  readonly amount: number;
  readonly companyCountryCode?: string | null;
  readonly operation: string;
  readonly returnUrl: string;
  /** Whether Odoo serves the charge from an HTTP request (a cardholder is present). */
  readonly inRequestContext?: boolean;
  /** `payment.utils.generate_access_token(reference, amount)` for the success URL. */
  readonly accessToken?: string | null;
}

/** The v3 `payment_requests` payload of a saved-token charge (:270-322). */
export interface TokenChargePayload {
  reference_id: string;
  type: 'PAY';
  country: string | false;
  currency: string;
  request_amount: number;
  capture_method: 'AUTOMATIC';
  payment_token_id: string;
  channel_properties?: {
    card_on_file_type: 'MERCHANT_UNSCHEDULED' | 'CUSTOMER_UNSCHEDULED';
    success_return_url: string;
    failure_return_url: string;
  };
}

export function buildTokenChargePayload(input: TokenChargePayloadInput): TokenChargePayload {
  const payload: TokenChargePayload = {
    reference_id: input.reference,
    type: 'PAY',
    // Xendit only accepts the countries it operates in, i.e. the merchant's.
    country: input.companyCountryCode || false,
    currency: input.currencyName,
    request_amount: getRoundedAmount({
      amount: input.amount,
      currencyName: input.currencyName,
      currencyDecimalPlaces: input.currencyDecimalPlaces,
    }),
    capture_method: 'AUTOMATIC',
    payment_token_id: input.tokenRef,
  };

  if (input.paymentMethodCode === 'card') {
    // Only used if the card unexpectedly requires a 3DS challenge; the transaction state is
    // otherwise updated by the webhook regardless of whether this URL is ever visited.
    let successReturnUrl = input.returnUrl;
    if (input.inRequestContext) {
      const successUrlParams = urlEncode({
        tx_ref: input.reference,
        access_token: input.accessToken ?? '',
        success: 'true',
      });
      successReturnUrl = `${input.returnUrl}?${successUrlParams}`;
    }
    // Offline charges (e.g. subscription renewals) have no cardholder present; flag them as
    // merchant- rather than customer-initiated to reduce the odds of a 3DS challenge.
    payload.channel_properties = {
      card_on_file_type:
        input.operation === 'offline' ? 'MERCHANT_UNSCHEDULED' : 'CUSTOMER_UNSCHEDULED',
      success_return_url: successReturnUrl,
      failure_return_url: input.returnUrl,
    };
  }
  return payload;
}

export interface LegacyTokenChargePayloadInput {
  readonly tokenRef: string;
  readonly reference: string;
  readonly amount: number;
  readonly currencyName: string;
  readonly currencyDecimalPlaces: number;
}

/** The legacy (v2) `credit_card_charges` payload (:323-340). */
export interface LegacyTokenChargePayload {
  token_id: string;
  external_id: string;
  amount: number;
  currency: string;
  is_recurring: true;
}

export function buildLegacyTokenChargePayload(
  input: LegacyTokenChargePayloadInput,
): LegacyTokenChargePayload {
  return {
    token_id: input.tokenRef,
    external_id: input.reference,
    amount: getRoundedAmount({
      amount: input.amount,
      currencyName: input.currencyName,
      currencyDecimalPlaces: input.currencyDecimalPlaces,
    }),
    currency: input.currencyName,
    // Ensure that next payments will not require 3DS.
    is_recurring: true,
  };
}

/** _send_payment_request (232-247): a token is required to charge it. */
export function hasTokenReference(tokenRef: string | null | undefined): tokenRef is string {
  return typeof tokenRef === 'string' && tokenRef.length > 0;
}

export type TokenChargeKind = 'v3' | 'legacy';

/**
 * _xendit_create_charge (248-269): v3 tokens (prefixed) go through `payment_requests`, older
 * tokens through the legacy endpoint. The charge request itself is the caller's.
 */
export function getTokenChargeKind(tokenRef: string): TokenChargeKind {
  return tokenRef.startsWith(V3_TOKEN_ID_PREFIX) ? 'v3' : 'legacy';
}
