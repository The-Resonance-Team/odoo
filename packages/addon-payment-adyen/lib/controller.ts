// Pure port of the payload decisions of the Odoo 20 payment_adyen controller.
// Source: odoo-old/addons/payment_adyen/controllers/main.py:27-197.
// HTTP routes, request/session handling, recordsets and access tokens stay
// with the caller; these functions take plain values.

import type { AdyenCurrency, AdyenFormattedAmount } from './currency';
import { type AdyenPartnerAddresses, type AdyenPartnerName, formatPartnerName } from './partner';
import {
  type ApplicationInfo,
  type LineItem,
  getApplicationInfo,
  getCaptureDelayHours,
  getLineItems,
} from './payload';
import { joinUrl } from './url';

export interface PaymentMethodsRequestInput {
  readonly merchantAccount: string;
  readonly formattedAmount: AdyenFormattedAmount;
  readonly countryCode: string;
  readonly shopperLocale: string;
  readonly shopperReference: string | null;
}

export interface PaymentMethodsRequestData {
  readonly merchantAccount: string;
  readonly amount: AdyenFormattedAmount;
  readonly countryCode: string;
  readonly shopperLocale: string;
  readonly shopperReference: string | null;
  readonly channel: 'Web';
}

/** `adyen_payment_methods` data (:27-58). Odoo sends `false` for no partner;
 * the port sends null.
 */
export function buildPaymentMethodsRequestData(
  input: PaymentMethodsRequestInput,
): PaymentMethodsRequestData {
  return {
    merchantAccount: input.merchantAccount,
    amount: input.formattedAmount,
    countryCode: input.countryCode, // ISO 3166-1 alpha-2 (e.g.: 'BE')
    shopperLocale: input.shopperLocale, // IETF BCP 47 language tag (e.g.: 'fr-BE')
    shopperReference: input.shopperReference,
    channel: 'Web',
  };
}

export interface DirectPaymentRequestInput {
  readonly merchantAccount: string;
  readonly convertedAmount: number;
  readonly currency: AdyenCurrency;
  readonly odooVersion: string;
  readonly countryCode: string;
  readonly reference: string;
  readonly paymentMethod: Record<string, unknown>;
  readonly shopperReference: string;
  readonly shopperIp: string;
  readonly partnerEmail: string;
  readonly partnerName: string;
  readonly partnerPhone: string;
  readonly tokenize: boolean;
  readonly browserInfo?: Record<string, unknown> | null;
  readonly baseUrl: string;
  readonly addresses?: AdyenPartnerAddresses;
  readonly captureManually: boolean;
}

export interface DirectPaymentRequestData {
  readonly merchantAccount: string;
  readonly amount: { readonly value: number; readonly currency: string };
  readonly applicationInfo: ApplicationInfo;
  readonly countryCode: string;
  readonly reference: string;
  readonly paymentMethod: Record<string, unknown>;
  readonly shopperReference: string;
  readonly recurringProcessingModel: 'CardOnFile';
  readonly shopperIP: string;
  readonly shopperInteraction: 'Ecommerce';
  readonly shopperEmail: string;
  readonly shopperName: AdyenPartnerName;
  readonly telephoneNumber: string;
  readonly storePaymentMethod: boolean;
  readonly authenticationData: {
    readonly threeDSRequestData: { readonly nativeThreeDS: 'preferred' };
  };
  readonly channel: 'web';
  readonly origin: string;
  readonly browserInfo?: Record<string, unknown> | null;
  readonly returnUrl: string;
  readonly billingAddress?: NonNullable<AdyenPartnerAddresses['billingAddress']>;
  readonly deliveryAddress?: NonNullable<AdyenPartnerAddresses['deliveryAddress']>;
  readonly lineItems: readonly LineItem[];
  readonly captureDelayHours?: 0;
}

/** The `returnUrl` matching a redirected payment back to its transaction. */
export function getReturnUrl(baseUrl: string, reference: string): string {
  return joinUrl(baseUrl, `/payment/adyen/return?merchantReference=${reference}`);
}

/** `adyen_payments` data (:61-163); the access-token check is the caller's. */
export function buildDirectPaymentRequestData(
  input: DirectPaymentRequestInput,
): DirectPaymentRequestData {
  return {
    merchantAccount: input.merchantAccount,
    amount: { value: input.convertedAmount, currency: input.currency.name }, // ISO 4217
    applicationInfo: getApplicationInfo(input.odooVersion),
    countryCode: input.countryCode, // ISO 3166-1 alpha-2 (e.g.: 'BE')
    reference: input.reference,
    paymentMethod: input.paymentMethod,
    shopperReference: input.shopperReference,
    recurringProcessingModel: 'CardOnFile', // Most susceptible to trigger a 3DS check
    shopperIP: input.shopperIp,
    shopperInteraction: 'Ecommerce',
    shopperEmail: input.partnerEmail || '',
    shopperName: formatPartnerName(input.partnerName),
    telephoneNumber: input.partnerPhone || '',
    storePaymentMethod: input.tokenize, // True by default on Adyen side
    authenticationData: { threeDSRequestData: { nativeThreeDS: 'preferred' } },
    channel: 'web', // Required to support 3DS
    origin: input.baseUrl, // Required to support 3DS
    browserInfo: input.browserInfo, // Required to support 3DS
    returnUrl: getReturnUrl(input.baseUrl, input.reference),
    ...(input.addresses ?? {}),
    lineItems: getLineItems(input.convertedAmount, input.reference),
    ...getCaptureDelayHours(input.captureManually),
  };
}

/** `adyen_payment_details` receives the redirect result wrapped in `details`. */
export function getRedirectDetails(redirectResult: string): {
  readonly details: { readonly redirectResult: string };
} {
  return { details: { redirectResult } };
}
