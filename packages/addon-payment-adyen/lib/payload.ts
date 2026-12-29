// Pure port of the Adyen API request payloads built by Odoo 20 payment_adyen.
// Sources:
//   odoo-old/addons/payment_adyen/models/payment_transaction.py:44-200
//   odoo-old/addons/payment_adyen/controllers/main.py:27-197
// Recordsets, HTTP transport and idempotency keys stay with the caller.

import { type AdyenCurrency, getAdyenCurrencyDecimals, toMinorCurrencyUnits } from './currency';
import { type AdyenPartnerAddresses, type AdyenPartnerName, formatPartnerName } from './partner';

/** `applicationInfo.externalPlatform` as sent to Adyen. */
export interface ApplicationInfo {
  readonly externalPlatform: {
    readonly name: 'Odoo';
    readonly version: string;
    readonly integrator: 'Odoo SA';
  };
}

/** `release.version` is the caller's value. */
export function getApplicationInfo(odooVersion: string): ApplicationInfo {
  return { externalPlatform: { name: 'Odoo', version: odooVersion, integrator: 'Odoo SA' } };
}

export interface LineItem {
  readonly amountIncludingTax: number;
  readonly quantity: '1';
  readonly description: string;
}

/** The single line item both payment payloads send. */
export function getLineItems(convertedAmount: number, description: string): readonly LineItem[] {
  return [{ amountIncludingTax: convertedAmount, quantity: '1', description }];
}

/** `captureDelayHours=0` unless the provider captures manually. */
export function getCaptureDelayHours(captureManually: boolean): { captureDelayHours?: 0 } {
  return captureManually ? {} : { captureDelayHours: 0 };
}

export interface AmountRequestData {
  readonly merchantAccount: string;
  readonly amount: { readonly value: number; readonly currency: string };
  readonly reference: string;
}

/** `_send_capture_request` (:107-139): the amount in minor units. */
export function buildCaptureRequestData(input: {
  readonly merchantAccount: string;
  readonly amount: number;
  readonly currency: AdyenCurrency;
  readonly reference: string;
}): AmountRequestData {
  return {
    merchantAccount: input.merchantAccount,
    amount: {
      value: toMinorCurrencyUnits(input.amount, getAdyenCurrencyDecimals(input.currency)),
      currency: input.currency.name,
    },
    reference: input.reference,
  };
}

/** `_send_void_request` (:141-167). */
export function buildVoidRequestData(input: {
  readonly merchantAccount: string;
  readonly reference: string;
}): { readonly merchantAccount: string; readonly reference: string } {
  return { merchantAccount: input.merchantAccount, reference: input.reference };
}

/** `_send_refund_request` (:169-200): the amount is negated first.
 *
 * Odoo passes `-self.amount` (refund transactions store a negative amount);
 * the source-transaction chain walk is the caller's recordset navigation.
 */
export function buildRefundRequestData(input: {
  readonly merchantAccount: string;
  readonly amount: number;
  readonly currency: AdyenCurrency;
  readonly reference: string;
}): AmountRequestData {
  return {
    merchantAccount: input.merchantAccount,
    amount: {
      value: toMinorCurrencyUnits(-input.amount, getAdyenCurrencyDecimals(input.currency)),
      currency: input.currency.name,
    },
    reference: input.reference,
  };
}

export interface TokenPaymentRequestInput {
  readonly merchantAccount: string;
  readonly amount: number;
  readonly currency: AdyenCurrency;
  readonly countryCode: string;
  readonly reference: string;
  readonly tokenProviderReference: string;
  readonly shopperReference: string;
  readonly shopperIp: string;
  readonly partnerEmail: string;
  readonly partnerName: string;
  readonly partnerPhone: string;
  readonly addresses?: AdyenPartnerAddresses;
  readonly captureManually: boolean;
  readonly odooVersion: string;
}

/** `_send_payment_request` (:44-105) for a tokenized payment. */
export interface TokenPaymentRequestData {
  readonly merchantAccount: string;
  readonly amount: { readonly value: number; readonly currency: string };
  readonly applicationInfo: ApplicationInfo;
  readonly countryCode: string;
  readonly reference: string;
  readonly paymentMethod: { readonly storedPaymentMethodId: string };
  readonly shopperReference: string;
  readonly recurringProcessingModel: 'Subscription';
  readonly shopperIP: string;
  readonly shopperInteraction: 'ContAuth';
  readonly shopperEmail: string;
  readonly shopperName: AdyenPartnerName;
  readonly telephoneNumber: string;
  readonly billingAddress?: NonNullable<AdyenPartnerAddresses['billingAddress']>;
  readonly deliveryAddress?: NonNullable<AdyenPartnerAddresses['deliveryAddress']>;
  readonly lineItems: readonly LineItem[];
  readonly captureDelayHours?: 0;
}

export function buildTokenPaymentRequestData(
  input: TokenPaymentRequestInput,
): TokenPaymentRequestData {
  const convertedAmount = toMinorCurrencyUnits(
    input.amount,
    getAdyenCurrencyDecimals(input.currency),
  );
  return {
    merchantAccount: input.merchantAccount,
    amount: { value: convertedAmount, currency: input.currency.name },
    applicationInfo: getApplicationInfo(input.odooVersion),
    countryCode: input.countryCode,
    reference: input.reference,
    paymentMethod: { storedPaymentMethodId: input.tokenProviderReference },
    shopperReference: input.shopperReference,
    recurringProcessingModel: 'Subscription',
    shopperIP: input.shopperIp,
    shopperInteraction: 'ContAuth',
    shopperEmail: input.partnerEmail,
    shopperName: formatPartnerName(input.partnerName),
    telephoneNumber: input.partnerPhone,
    ...(input.addresses ?? {}),
    lineItems: getLineItems(convertedAmount, input.reference),
    ...getCaptureDelayHours(input.captureManually),
  };
}
