// Pure ports of payment.transaction._redsys_prepare_merchant_parameters
// (payment_redsys/models/payment_transaction.py:102-150),
// _redsys_prepare_request_payload (:83-100) and _get_specific_rendering_values
// (:56-71). Records, the running instance's base URL, partner records and
// token records stay with the caller.

import { redsysPaymentMethodCode } from './const';
import { RETURN_URL, WEBHOOK_URL } from './controller';
import { encodeMerchantParameters } from './encoding';
import type { CurrencyInfo } from './money';
import { toMinorCurrencyUnits } from './money';
import { buildRequestUrl } from './provider';
import { calculateSignature } from './signature';
import { joinUrl } from './url';

export interface PartnerInfo {
  readonly city?: string | null;
  readonly address?: string | null;
  readonly zip?: string | null;
  readonly name?: string | null;
  readonly email?: string | null;
  /** Numeric country code; the caller resolves it from payment's COUNTRY_NUMERIC_CODES. */
  readonly countryNumericCode?: string | null;
  /** State code, omitted from the EMV3DS payload when empty. */
  readonly stateCode?: string | null;
}

export interface TokenInfo {
  readonly providerRef: string;
}

export interface MerchantParametersInput {
  readonly amount: number;
  readonly currency: CurrencyInfo;
  readonly merchantCode: string;
  readonly merchantTerminal: string;
  readonly reference: string;
  readonly baseUrl: string;
  readonly paymentMethodCode?: string | null;
  readonly partner: PartnerInfo;
  readonly tokenize?: boolean;
  readonly token?: TokenInfo | null;
}

/** `_redsys_prepare_merchant_parameters` (payment_transaction.py:102-150). */
export function prepareMerchantParameters(input: MerchantParametersInput): Record<string, unknown> {
  const returnUrl = joinUrl(input.baseUrl, RETURN_URL);
  const webhookUrl = joinUrl(input.baseUrl, WEBHOOK_URL);
  const emv3ds: Record<string, string | null> = {
    billAddrCity: input.partner.city ?? null,
    billAddrCountry: input.partner.countryNumericCode ?? '',
    billAddrLine1: input.partner.address ?? null,
    billAddrPostCode: input.partner.zip ?? null,
    cardholderName: input.partner.name ?? null,
    email: input.partner.email ?? null,
  };
  if (input.partner.stateCode) emv3ds.billAddrState = input.partner.stateCode;

  const parameters: Record<string, unknown> = {
    DS_MERCHANT_AMOUNT: String(toMinorCurrencyUnits(input.amount, input.currency.decimalPlaces)),
    DS_MERCHANT_CURRENCY: input.currency.isoNumeric,
    DS_MERCHANT_MERCHANTCODE: input.merchantCode,
    DS_MERCHANT_TERMINAL: input.merchantTerminal,
    DS_MERCHANT_ORDER: input.reference,
    DS_MERCHANT_MERCHANTURL: webhookUrl,
    DS_MERCHANT_TRANSACTIONTYPE: '0', // Authorization
    DS_MERCHANT_URLOK: returnUrl,
    DS_MERCHANT_URLKO: returnUrl,
    DS_MERCHANT_PAYMETHODS: redsysPaymentMethodCode(input.paymentMethodCode),
    DS_MERCHANT_EMV3DS: emv3ds,
  };
  if (input.tokenize) {
    parameters.DS_MERCHANT_COF_INI = 'S';
    parameters.DS_MERCHANT_COF_TYPE = 'R';
    parameters.DS_MERCHANT_IDENTIFIER = 'REQUIRED';
  } else if (input.token != null) {
    parameters.DS_MERCHANT_COF_TYPE = 'R';
    parameters.DS_MERCHANT_DIRECTPAYMENT = 'true';
    parameters.DS_MERCHANT_EXCEP_SCA = 'MIT';
    parameters.DS_MERCHANT_IDENTIFIER = input.token.providerRef;
  }
  return parameters;
}

export interface RequestPayload {
  readonly Ds_MerchantParameters: string;
  readonly Ds_Signature: string;
  readonly Ds_SignatureVersion: 'HMAC_SHA256_V1';
}

export interface RequestPayloadInput {
  readonly merchantParameters: Record<string, unknown>;
  readonly reference: string;
  readonly secretKey: string;
}

/** `_redsys_prepare_request_payload` (payment_transaction.py:83-100). */
export function prepareRequestPayload(input: RequestPayloadInput): RequestPayload {
  const encoded = encodeMerchantParameters(input.merchantParameters);
  return {
    Ds_MerchantParameters: encoded,
    Ds_Signature: calculateSignature(encoded, input.reference, input.secretKey),
    Ds_SignatureVersion: 'HMAC_SHA256_V1',
  };
}

export interface RenderingValues {
  readonly api_url: string;
  readonly url_params: RequestPayload;
}

/** `_get_specific_rendering_values` (payment_transaction.py:56-71). */
export function prepareRenderingValues(payload: RequestPayload, isLive: boolean): RenderingValues {
  return { api_url: buildRequestUrl('/realizarPago', isLive), url_params: payload };
}
