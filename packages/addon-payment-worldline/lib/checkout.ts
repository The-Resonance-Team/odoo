// Hosted checkout session payload of Odoo 20 `payment_worldline`.
// Source: odoo-old/addons/payment_worldline/models/payment_transaction.py
// `_worldline_create_checkout_session` (pinned 67611077d3ee). The API call,
// ORM records and URL fetching stay with the caller; plain values go in.

import { PAYMENT_METHODS_MAPPING, REDIRECT_PAYMENT_METHODS, RETURN_URL } from './const';
import { splitPartnerName, toMinorCurrencyUnits } from './currency';

export interface CheckoutCurrency {
  readonly name: string;
  readonly decimalPlaces: number;
}

export interface CheckoutPartner {
  /** The partner language, e.g. `en_US`; Odoo's `partner_lang`. */
  readonly lang?: string | null;
  readonly name?: string | null;
  readonly email?: string | null;
  /** Odoo's `partner_address` (street and street2). */
  readonly address?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  /** The state name, as Odoo's `partner_state_id.name` gives it. */
  readonly stateName?: string | null;
  readonly countryCode?: string | null;
  readonly phone?: string | null;
}

export interface CheckoutPaymentMethod {
  readonly code: string;
  /** Whether the method has brand payment methods linked. */
  readonly hasBrandIds: boolean;
}

export interface CheckoutSessionInput {
  readonly baseUrl: string;
  readonly providerId: number;
  readonly reference: string;
  readonly amount: number;
  readonly currency: CheckoutCurrency;
  readonly partner: CheckoutPartner;
  readonly paymentMethod: CheckoutPaymentMethod;
  readonly tokenize: boolean;
}

export interface AmountOfMoney {
  readonly amount: number;
  readonly currencyCode: string;
}

export interface BillingAddress {
  readonly city: string;
  readonly countryCode: string | null;
  readonly state: string;
  readonly street: string;
  readonly zip: string;
}

export interface ContactDetails {
  readonly emailAddress: string;
  readonly phoneNumber: string;
}

export interface PersonalInformation {
  readonly name: { readonly firstName: string; readonly surname: string };
}

export interface CheckoutCustomer {
  readonly billingAddress: BillingAddress;
  readonly contactDetails: ContactDetails;
  readonly personalInformation: PersonalInformation;
}

export interface CheckoutOrder {
  readonly amountOfMoney: AmountOfMoney;
  readonly customer: CheckoutCustomer;
  readonly references: { readonly descriptor: string; readonly merchantReference: string };
}

export interface PaymentProductFilters {
  readonly restrictTo: { readonly groups: readonly string[] };
}

export interface HostedCheckoutInput {
  readonly locale: string;
  readonly returnUrl: string;
  readonly showResultPage: boolean;
  readonly paymentProductFilters?: PaymentProductFilters;
}

export interface RedirectPaymentMethodInput {
  readonly requiresApproval: boolean;
  readonly paymentProductId: number;
  readonly redirectionData: { readonly returnUrl: string };
}

export interface CardPaymentMethodInput {
  readonly authorizationMode: string;
  readonly tokenize: boolean;
  readonly paymentProductId?: number;
}

export interface CheckoutSessionPayload {
  readonly hostedCheckoutSpecificInput: HostedCheckoutInput;
  readonly order: CheckoutOrder;
  readonly redirectPaymentMethodSpecificInput?: RedirectPaymentMethodInput;
  readonly cardPaymentMethodSpecificInput?: CardPaymentMethodInput;
}

// odoo.tools.urls.urljoin for a trusted base and a relative route: keep the
// base and join the path with exactly one slash.
function joinUrl(base: string, route: string): string {
  return `${base.replace(/\/+$/, '')}/${route.replace(/^\/+/, '')}`;
}

/** The return URL with the provider id query parameter (werkzeug url_encode). */
export function buildReturnUrl(baseUrl: string, providerId: number): string {
  return `${joinUrl(baseUrl, RETURN_URL)}?provider_id=${encodeURIComponent(String(providerId))}`;
}

/**
 * `_worldline_create_checkout_session`: the hosted checkout payload, before
 * `_send_api_request('POST', 'hostedcheckouts', json=payload)`.
 */
export function buildCheckoutSessionPayload(input: CheckoutSessionInput): CheckoutSessionPayload {
  const returnUrl = buildReturnUrl(input.baseUrl, input.providerId);
  const [firstName, lastName] = splitPartnerName(input.partner.name ?? '');
  // Mutable while the payload is assembled; the exported types are readonly.
  const hostedCheckoutSpecificInput: {
    locale: string;
    returnUrl: string;
    showResultPage: boolean;
    paymentProductFilters?: PaymentProductFilters;
  } = {
    locale: input.partner.lang ?? '',
    returnUrl,
    showResultPage: false,
  };
  const payload: {
    hostedCheckoutSpecificInput: typeof hostedCheckoutSpecificInput;
    order: CheckoutOrder;
    redirectPaymentMethodSpecificInput?: RedirectPaymentMethodInput;
    cardPaymentMethodSpecificInput?: {
      authorizationMode: string;
      tokenize: boolean;
      paymentProductId?: number;
    };
  } = {
    hostedCheckoutSpecificInput,
    order: {
      amountOfMoney: {
        amount: toMinorCurrencyUnits(input.amount, input.currency.decimalPlaces),
        currencyCode: input.currency.name,
      },
      customer: {
        billingAddress: {
          city: input.partner.city ?? '',
          countryCode: input.partner.countryCode || null,
          state: input.partner.stateName ?? '',
          street: input.partner.address ?? '',
          zip: input.partner.zip ?? '',
        },
        contactDetails: {
          emailAddress: input.partner.email ?? '',
          phoneNumber: input.partner.phone ?? '',
        },
        personalInformation: { name: { firstName, surname: lastName } },
      },
      references: { descriptor: input.reference, merchantReference: input.reference },
    },
  };

  if (REDIRECT_PAYMENT_METHODS.has(input.paymentMethod.code)) {
    payload.redirectPaymentMethodSpecificInput = {
      requiresApproval: false, // Force the capture.
      paymentProductId: PAYMENT_METHODS_MAPPING[input.paymentMethod.code],
      redirectionData: { returnUrl },
    };
  } else {
    payload.cardPaymentMethodSpecificInput = {
      authorizationMode: 'SALE', // Force the capture.
      tokenize: input.tokenize,
    };
    if (!input.paymentMethod.hasBrandIds && input.paymentMethod.code !== 'card') {
      payload.cardPaymentMethodSpecificInput.paymentProductId =
        PAYMENT_METHODS_MAPPING[input.paymentMethod.code] ?? 0;
    } else {
      payload.hostedCheckoutSpecificInput.paymentProductFilters = {
        restrictTo: { groups: ['cards'] },
      };
    }
  }
  return payload;
}
