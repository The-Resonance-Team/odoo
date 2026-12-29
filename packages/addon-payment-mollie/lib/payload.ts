// Pure ports of the payment request payload builders in
// payment_mollie/models/payment_transaction.py (pinned 20.0, 67611077d3ee).
// The API calls that create customers and payments stay with the caller.

import { PAYMENT_METHODS_MAPPING, RETURN_URL, SUPPORTED_LOCALES, WEBHOOK_URL } from './constants';
import { formatAmountValue, splitPartnerName } from './payment-utils';
import { joinUrl } from './urls';

/** A res.partner reduced to the fields the billing address reads. */
export interface BillingPartner {
  readonly name: string;
  readonly email: string | null;
  /** partner_address: formatPartnerAddress(street, street2). */
  readonly address: string;
  readonly zip: string;
  readonly city: string;
  /** partner_country_id, reduced to its code; null when unset. */
  readonly country: { readonly code: string } | null;
}

export interface BillingAddressPayload {
  givenName: string;
  familyName: string;
  email: string;
  streetAndNumber?: string;
  postalCode?: string;
  city?: string;
  country?: string;
}

/**
 * _mollie_prepare_billing_address_payload (payment_transaction.py:120-144):
 * the split partner name and email always; the street, postal code, city and
 * country only when all four are set.
 */
export function prepareBillingAddressPayload(partner: BillingPartner): BillingAddressPayload {
  const [givenName, familyName] = splitPartnerName(partner.name);
  const billingAddress: BillingAddressPayload = {
    givenName,
    familyName,
    email: partner.email || '',
  };
  if (partner.address && partner.zip && partner.city && partner.country) {
    billingAddress.streetAndNumber = partner.address;
    billingAddress.postalCode = partner.zip;
    billingAddress.city = partner.city;
    billingAddress.country = partner.country.code;
  }
  return billingAddress;
}

export interface PaymentCurrency {
  readonly name: string;
  readonly decimalPlaces: number;
  /**
   * ISO 4217 minor units when known. Odoo prefers CURRENCY_MINOR_UNITS over
   * decimal_places; resolving that map stays with the caller.
   */
  readonly minorUnits?: number;
}

/** The token branch of the payload: one-off, tokenization or saved token. */
export type PaymentSequence =
  | { readonly type: 'oneoff' }
  | { readonly type: 'first'; readonly customerId: string }
  | { readonly type: 'recurring'; readonly customerId: string; readonly mandateId: string };

export interface PaymentRequestInput {
  readonly reference: string;
  readonly amount: number;
  readonly currency: PaymentCurrency;
  /** env.context['lang']; null when absent. */
  readonly lang: string | null;
  readonly paymentMethodCode: string;
  /** provider.get_base_url(). */
  readonly baseUrl: string;
  readonly partner: BillingPartner;
  readonly sequence: PaymentSequence;
}

export interface AmountPayload {
  currency: string;
  value: string;
}

export interface PaymentLine {
  description: string;
  quantity: number;
  unitPrice: AmountPayload;
  totalAmount: AmountPayload;
}

export interface PaymentRequestPayload {
  description: string;
  amount: AmountPayload;
  locale: string;
  method?: string[];
  redirectUrl: string;
  webhookUrl: string;
  billingAddress: BillingAddressPayload;
  lines: PaymentLine[];
  sequenceType: 'oneoff' | 'first' | 'recurring';
  customerId?: string;
  mandateId?: string;
}

/** The locale line (:69): a supported context language, else en_US. */
export function resolveLocale(lang: string | null | undefined): string {
  return lang && SUPPORTED_LOCALES.includes(lang) ? lang : 'en_US';
}

/**
 * _mollie_prepare_payment_request_payload (payment_transaction.py:49-105):
 * the Mollie payment payload. The redirect and webhook URLs carry the
 * transaction reference because Mollie does not return it. A saved token
 * makes a recurring payment and drops the method; tokenization makes a first
 * payment with the customer created by the caller; otherwise it is one-off.
 */
export function preparePaymentRequestPayload(input: PaymentRequestInput): PaymentRequestPayload {
  const decimalPlaces = input.currency.minorUnits ?? input.currency.decimalPlaces;
  const amountValue = formatAmountValue(input.amount, decimalPlaces);
  const redirectUrl = joinUrl(input.baseUrl, RETURN_URL);
  const webhookUrl = joinUrl(input.baseUrl, WEBHOOK_URL);

  const payload: PaymentRequestPayload = {
    description: input.reference,
    amount: { currency: input.currency.name, value: amountValue },
    locale: resolveLocale(input.lang),
    method: [PAYMENT_METHODS_MAPPING[input.paymentMethodCode] ?? input.paymentMethodCode],
    redirectUrl: `${redirectUrl}?ref=${input.reference}`,
    webhookUrl: `${webhookUrl}?ref=${input.reference}`,
    billingAddress: prepareBillingAddressPayload(input.partner),
    lines: [
      {
        description: 'Odoo purchase',
        quantity: 1,
        unitPrice: { currency: input.currency.name, value: amountValue },
        totalAmount: { currency: input.currency.name, value: amountValue },
      },
    ],
    sequenceType: 'oneoff',
  };

  if (input.sequence.type === 'recurring') {
    payload.sequenceType = 'recurring';
    payload.customerId = input.sequence.customerId;
    payload.mandateId = input.sequence.mandateId;
    delete payload.method;
  } else if (input.sequence.type === 'first') {
    payload.sequenceType = 'first';
    payload.customerId = input.sequence.customerId;
  }
  return payload;
}

export interface CustomerPayload {
  name: string;
  email: string | null;
}

/**
 * _mollie_create_customer's payload (payment_transaction.py:116): the partner
 * name and email. Sending it and reading the response id stay with the
 * caller.
 */
export function prepareCustomerPayload(
  partnerName: string,
  partnerEmail: string | null,
): CustomerPayload {
  return { name: partnerName, email: partnerEmail };
}
