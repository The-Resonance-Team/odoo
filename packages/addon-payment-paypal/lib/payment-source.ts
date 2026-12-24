// Pure port of the PayPal payment source and alternative payment method
// payloads of payment_paypal (Odoo 20 @ 67611077d3ee).
import type { PaypalAddressValues } from './address';
import { PAYMENT_CANCEL_ROUTE, PAYMENT_RETURN_ROUTE } from './const';
import type { PaypalLineItemsPayload } from './line-items';
import { joinUrl, urlencode } from './urls';

export interface PaypalTokenInfo {
  readonly providerRef: string;
}

export interface PaypalPaymentSourceInput {
  readonly paymentMethodCode: string;
  /** The transaction reference embedded in the return URLs. */
  readonly reference: string;
  readonly partnerName: string;
  readonly token?: PaypalTokenInfo | null;
  readonly tokenize: boolean;
  readonly operation: string;
  readonly invoiceAddressValues: PaypalAddressValues;
  readonly hasShipping: boolean;
  readonly baseUrl: string;
  readonly accessToken: string;
  readonly threeDsPolicy: 'SCA_ALWAYS' | 'SCA_WHEN_REQUIRED';
}

/**
 * `_paypal_build_return_urls`: the return and cancel URLs, carrying the
 * transaction reference and its access token as query parameters.
 */
export function buildReturnUrls(input: {
  readonly baseUrl: string;
  readonly reference: string;
  readonly accessToken: string;
}): [string, string] {
  const params = urlencode({ reference: input.reference, access_token: input.accessToken });
  return [
    `${joinUrl(input.baseUrl, PAYMENT_RETURN_ROUTE)}?${params}`,
    `${joinUrl(input.baseUrl, PAYMENT_CANCEL_ROUTE)}?${params}`,
  ];
}

/** Python `partner_name.split()` and the first/last split
 * `payment_utils.split_partner_name` performs. */
export function splitPartnerName(partnerName: string): [string, string] {
  const parts = partnerName.split(/\s+/).filter(Boolean);
  if (parts.length === 0) throw new Error('empty partner name');
  if (parts.length === 1) return [parts[0], ''];
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

export interface PaypalCardPaymentSourceInput {
  readonly returnUrl: string;
  readonly cancelUrl: string;
  readonly invoiceAddressValues: PaypalAddressValues;
  readonly partnerName: string;
  readonly token?: PaypalTokenInfo | null;
  readonly tokenize: boolean;
  readonly threeDsPolicy: 'SCA_ALWAYS' | 'SCA_WHEN_REQUIRED';
}

/** `_paypal_prepare_card_payment_source_payload`. */
export function prepareCardPaymentSourcePayload(
  input: PaypalCardPaymentSourceInput,
): Record<string, unknown> {
  const cardData: Record<string, unknown> = {
    experience_context: { return_url: input.returnUrl, cancel_url: input.cancelUrl },
  };
  if (input.token) {
    cardData.vault_id = input.token.providerRef;
    cardData.stored_credential = {
      payment_initiator: 'MERCHANT',
      payment_type: 'UNSCHEDULED',
      usage: 'SUBSEQUENT',
    };
    return cardData;
  }
  cardData.name = input.partnerName;
  cardData.billing_address = input.invoiceAddressValues.address ?? {};
  const attributes: { verification: { method: string }; vault?: { store_in_vault: string } } = {
    verification: { method: input.threeDsPolicy },
  };
  cardData.attributes = attributes;
  if (input.tokenize) {
    cardData.stored_credential = {
      payment_initiator: 'CUSTOMER',
      payment_type: 'ONE_TIME',
      usage: 'FIRST',
    };
    attributes.vault = { store_in_vault: 'ON_SUCCESS' };
  }
  return cardData;
}

/** `_paypal_prepare_payment_source_payload`. */
export function preparePaymentSourcePayload(
  input: PaypalPaymentSourceInput,
): Record<string, unknown> {
  const [returnUrl, cancelUrl] = buildReturnUrls({
    baseUrl: input.baseUrl,
    reference: input.reference,
    accessToken: input.accessToken,
  });
  if (input.paymentMethodCode === 'card') {
    return {
      card: prepareCardPaymentSourcePayload({
        returnUrl,
        cancelUrl,
        invoiceAddressValues: input.invoiceAddressValues,
        partnerName: input.partnerName,
        token: input.token,
        tokenize: input.tokenize,
        threeDsPolicy: input.threeDsPolicy,
      }),
    };
  }

  const [firstName, lastName] = splitPartnerName(input.partnerName);
  const paypalSource: Record<string, unknown> = {
    experience_context: {
      payment_method_preference: 'IMMEDIATE_PAYMENT_REQUIRED',
      landing_page: 'LOGIN',
      shipping_preference: input.hasShipping ? 'SET_PROVIDED_ADDRESS' : 'NO_SHIPPING',
      user_action: 'PAY_NOW',
      return_url: returnUrl,
      cancel_url: cancelUrl,
    },
    name: { given_name: firstName, surname: lastName },
    ...input.invoiceAddressValues,
  };
  if (input.token) {
    paypalSource.vault_id = input.token.providerRef;
    if (input.operation === 'offline') {
      paypalSource.stored_credential = { payment_initiator: 'MERCHANT', usage: 'SUBSEQUENT' };
    }
  } else if (input.tokenize) {
    paypalSource.attributes = {
      vault: {
        store_in_vault: 'ON_SUCCESS',
        usage_type: 'MERCHANT',
        customer_type: 'CONSUMER',
      },
    };
  }
  return { paypal: paypalSource };
}

export interface PaypalApmOrderInput {
  readonly paymentMethodCode: string;
  readonly reference: string;
  readonly companyName: string;
  readonly lineItemsPayload: PaypalLineItemsPayload;
  readonly partnerCountryCode: string | null;
  readonly companyCountryCode: string | null;
  readonly partnerName: string;
  readonly partnerEmail: string | null;
  readonly partnerLang: string | null;
  readonly userLang: string | null;
  readonly baseUrl: string;
  readonly accessToken: string;
}

/** `_paypal_prepare_apm_order_payload`. */
export function prepareApmOrderPayload(input: PaypalApmOrderInput): Record<string, unknown> {
  const [returnUrl, cancelUrl] = buildReturnUrls({
    baseUrl: input.baseUrl,
    reference: input.reference,
    accessToken: input.accessToken,
  });
  const locale = (input.partnerLang || input.userLang || 'en_US').replaceAll('_', '-');
  return {
    intent: 'CAPTURE',
    processing_instruction: 'ORDER_COMPLETE_ON_PAYMENT_APPROVAL',
    purchase_units: [
      {
        reference_id: input.reference,
        custom_id: input.reference,
        description: `${input.companyName}: ${input.reference}`,
        ...input.lineItemsPayload,
      },
    ],
    payment_source: {
      [input.paymentMethodCode]: {
        country_code: input.partnerCountryCode || input.companyCountryCode,
        name: input.partnerName,
        email: input.partnerEmail,
      },
    },
    application_context: { locale, return_url: returnUrl, cancel_url: cancelUrl },
  };
}

export interface PaypalSetupTokenInput {
  readonly paymentMethodCode: string;
  readonly brandName: string;
  readonly returnUrl: string;
  readonly cancelUrl: string;
  readonly threeDsPolicy: 'SCA_ALWAYS' | 'SCA_WHEN_REQUIRED';
}

/**
 * `_paypal_create_setup_token` request body: a card verification policy for
 * cards, a merchant/consumer wallet context otherwise. The return URLs come
 * from buildReturnUrls.
 */
export function prepareSetupTokenPayload(input: PaypalSetupTokenInput): Record<string, unknown> {
  const experienceContext = {
    brand_name: input.brandName,
    return_url: input.returnUrl,
    cancel_url: input.cancelUrl,
  };
  if (input.paymentMethodCode === 'card') {
    return {
      payment_source: {
        card: {
          verification_method: input.threeDsPolicy,
          experience_context: experienceContext,
        },
      },
    };
  }
  return {
    payment_source: {
      paypal: {
        usage_type: 'MERCHANT',
        customer_type: 'CONSUMER',
        experience_context: {
          ...experienceContext,
          payment_method_preference: 'IMMEDIATE_PAYMENT_REQUIRED',
          shipping_preference: 'NO_SHIPPING',
        },
      },
    },
  };
}
