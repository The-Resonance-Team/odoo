import { PAYMENT_METHODS_MAPPING, PAYMENT_RETURN_ROUTE, PAYMENT_STATUS_MAPPING } from './const';
import { paymentLocale } from './locale';
import { extractUrlParams, joinUrl, quotePlus } from './url';
import {
  PaymentData,
  pyTruthy,
  pyStr,
  splitPartnerName,
  identityNumber,
  CfInitializeInput,
} from './transaction';

export interface BasketItem {
  readonly id: number;
  readonly price: number;
  readonly name: 'Odoo purchase';
  readonly category1: 'Service';
  readonly itemType: 'VIRTUAL';
}

export interface BillingAddress {
  readonly address: string;
  readonly contactName: string;
  readonly city: string;
  readonly country: string;
}

export interface Buyer {
  readonly id: number;
  readonly name: string;
  readonly surname: string;
  readonly identityNumber: string;
  readonly email: string;
  readonly registrationAddress: string;
  readonly city: string;
  readonly country: string;
  readonly ip: '0';
}

/** The CF-initialize request body. */
export interface CfInitializePayload {
  readonly basketItems: readonly BasketItem[];
  readonly billingAddress: BillingAddress;
  readonly buyer: Buyer;
  readonly callbackUrl: string;
  readonly basketId: string;
  readonly currency: string;
  readonly locale: 'tr' | 'en';
  readonly paidPrice: number;
  readonly paymentSource: 'ODOO';
  readonly price: number;
}

/** The return URL: the payment return route with the transaction reference. */
function returnUrl(baseUrl: string, reference: string): string {
  return `${joinUrl(baseUrl, PAYMENT_RETURN_ROUTE)}?tx_ref=${quotePlus(reference)}`;
}

/**
 * _iyzico_prepare_cf_initialize_payload: the checkout-form request body. The
 * basket item is a dummy required by Iyzico; prices are the transaction
 * amount and the callback carries the reference.
 */
export function prepareCfInitializePayload(input: CfInitializeInput): CfInitializePayload {
  const [firstName, lastName] = splitPartnerName(input.partner.name);
  return {
    basketItems: [
      {
        id: input.transactionId,
        price: input.amount,
        name: 'Odoo purchase',
        category1: 'Service',
        itemType: 'VIRTUAL',
      },
    ],
    billingAddress: {
      address: input.partner.address,
      contactName: input.partner.name,
      city: input.partner.city,
      country: input.partner.countryName,
    },
    buyer: {
      id: input.partner.id,
      name: firstName,
      surname: lastName,
      identityNumber: identityNumber(input.partner.id),
      email: input.partner.email,
      registrationAddress: input.partner.address,
      city: input.partner.city,
      country: input.partner.countryName,
      ip: '0',
    },
    callbackUrl: returnUrl(input.baseUrl, input.reference),
    basketId: input.reference,
    currency: input.currencyName,
    locale: paymentLocale(input.language),
    paidPrice: input.amount,
    paymentSource: 'ODOO',
    price: input.amount,
  };
}

/**
 * The keys _get_specific_rendering_values hands to the redirect form. They
 * keep Odoo's spelling because they are the redirect form's contract.
 */
export interface RenderingValues {
  readonly api_url: string;
  readonly http_method: 'get';
  readonly url_params: Readonly<Record<string, string>>;
}

/**
 * _get_specific_rendering_values: the payment page URL, the GET method and
 * the URL's query parameters extracted so the form can pass them as inputs.
 */
export function buildRenderingValues(paymentPageUrl: string): RenderingValues {
  return {
    api_url: paymentPageUrl,
    http_method: 'get',
    url_params: extractUrlParams(paymentPageUrl),
  };
}

/**
 * _get_pm_from_code with const.PAYMENT_METHODS_MAPPING: the Iyzico-specific
 * code is mapped back to its generic code, then looked up among the provider's
 * payment methods. Null means no method matched.
 */
export function resolvePaymentMethodCode(
  specificCode: string,
  availableCodes: readonly string[],
): string | null {
  const specificToGeneric: Record<string, string> = {};
  for (const [generic, specific] of Object.entries(PAYMENT_METHODS_MAPPING)) {
    specificToGeneric[specific] = generic;
  }
  const genericCode = specificToGeneric[specificCode] ?? specificCode;
  return availableCodes.includes(genericCode) ? genericCode : null;
}

/** The state decision of _apply_updates. */
export type PaymentStatusOutcome =
  | { readonly state: 'pending' }
  | { readonly state: 'done' }
  | {
      readonly state: 'error';
      readonly message: string;
      /** True for a status outside PAYMENT_STATUS_MAPPING (Odoo logs a warning). */
      readonly unknownStatus: boolean;
    };

/**
 * The status branch of _apply_updates: pending statuses set pending, SUCCESS
 * sets done, FAILURE sets an error with the provider explanation, anything
 * else sets an error naming the unknown status.
 */
export function paymentStatusOutcome(status: unknown, explanation?: unknown): PaymentStatusOutcome {
  const code = typeof status === 'string' ? status : null;
  if (code !== null && PAYMENT_STATUS_MAPPING.pending.includes(code)) {
    return { state: 'pending' };
  }
  if (code !== null && PAYMENT_STATUS_MAPPING.done.includes(code)) {
    return { state: 'done' };
  }
  if (code !== null && PAYMENT_STATUS_MAPPING.error.includes(code)) {
    return {
      state: 'error',
      unknownStatus: false,
      message: `An error occurred during processing of your payment (code ${pyStr(
        status,
      )}: ${pyStr(explanation)}). Please try again.`,
    };
  }
  return {
    state: 'error',
    unknownStatus: true,
    message: `Unknown status code: ${pyStr(status)}`,
  };
}

/** What _apply_updates writes, for the caller to apply. */
export interface ApplyUpdatesPlan {
  /** payment_data.paymentId, null when absent. */
  readonly providerReference: string | number | null;
  /** The generic payment method code to assign, null to keep the current one. */
  readonly paymentMethodCode: string | null;
  readonly outcome: PaymentStatusOutcome;
}

/**
 * _apply_updates: the provider reference, the payment method brand and the
 * state decision from the payment data. The payment method code is the card
 * association when a card type is present, 'bank_transfer' when a bank name
 * is, and empty otherwise; it is lowercased and mapped before the lookup.
 */
export function planApplyUpdates(
  paymentData: PaymentData,
  availablePaymentMethodCodes: readonly string[],
): ApplyUpdatesPlan {
  let rawCode = '';
  if (pyTruthy(paymentData.cardType)) {
    rawCode = String(paymentData.cardAssociation ?? '');
  } else if (pyTruthy(paymentData.bankName)) {
    rawCode = 'bank_transfer';
  }
  const paymentId = paymentData.paymentId;
  return {
    providerReference:
      typeof paymentId === 'string' || typeof paymentId === 'number' ? paymentId : null,
    paymentMethodCode: resolvePaymentMethodCode(rawCode.toLowerCase(), availablePaymentMethodCodes),
    outcome: paymentStatusOutcome(paymentData.paymentStatus, paymentData.errorMessage),
  };
}

/** The amount data _extract_amount_data returns. */
export interface AmountData {
  /** payment_data.price, uncoerced by Odoo; only JSON scalars are kept. */
  readonly amount: number | string | null;
  /** payment_data.currency. */
  readonly currencyCode: string | null;
}

/** _extract_amount_data: the price and currency of the payment data. */
export function extractAmountData(paymentData: PaymentData): AmountData {
  const price = paymentData.price;
  const currency = paymentData.currency;
  return {
    amount: typeof price === 'number' || typeof price === 'string' ? price : null,
    currencyCode: typeof currency === 'string' ? currency : null,
  };
}
