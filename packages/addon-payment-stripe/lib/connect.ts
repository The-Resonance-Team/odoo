// Stripe Connect payloads.
// Source: Odoo 20 addons/payment_stripe/models/payment_provider.py:416-477 and
// controllers/onboarding.py:8-9.

import { getStripeCountry } from './provider';
import {
  encodeUrlParams,
  joinUrl,
  STRIPE_ONBOARDING_REFRESH_URL,
  STRIPE_ONBOARDING_RETURN_URL,
} from './urls';

/** The company values `_stripe_prepare_connect_account_payload` reads. */
export interface CompanyConnectValues {
  readonly name: string;
  readonly countryCode: string | null;
  readonly email: string | null;
  readonly city: string | null;
  readonly street: string | null;
  readonly street2: string | null;
  readonly zip: string | null;
  readonly stateName: string | null;
}

/** A Stripe form payload; null values are dropped by the HTTP client, like `requests`. */
export type StripeFormPayload = Readonly<Record<string, string | null>>;

/**
 * `_stripe_prepare_connect_account_payload` (payment_provider.py:416-439): the connected
 * account creation payload, with the company country mapped to its Stripe territory.
 */
export function buildConnectAccountPayload(company: CompanyConnectValues): StripeFormPayload {
  const country = getStripeCountry(company.countryCode);
  return {
    type: 'standard',
    country,
    email: company.email,
    business_type: 'company',
    'company[address][city]': company.city,
    'company[address][country]': country,
    'company[address][line1]': company.street,
    'company[address][line2]': company.street2,
    'company[address][postal_code]': company.zip,
    'company[address][state]': company.stateName,
    'company[name]': company.name,
    'business_profile[name]': company.name,
  };
}

/** The values `_stripe_create_account_link` reads. payment_provider.py:442-477. */
export interface AccountLinkValues {
  readonly baseUrl: string;
  readonly providerId: number;
  readonly connectedAccountId: string;
  /** The `ir.ui.menu` id; Odoo stringifies a missing id as `None` in the query string. */
  readonly menuId: number | string | null;
}

/** The Stripe account link creation payload. */
export interface AccountLinkPayload {
  readonly account: string;
  readonly return_url: string;
  readonly refresh_url: string;
  readonly type: 'account_onboarding';
}

/**
 * `_stripe_create_account_link` payload (payment_provider.py:442-477): the return and
 * refresh URLs carry the provider id, the menu id and, for refresh, the connected account id.
 */
export function buildAccountLinkPayload(values: AccountLinkValues): AccountLinkPayload {
  const returnParams = encodeUrlParams({
    provider_id: values.providerId,
    menu_id: values.menuId ?? 'None',
  });
  const refreshParams = encodeUrlParams({
    provider_id: values.providerId,
    menu_id: values.menuId ?? 'None',
    account_id: values.connectedAccountId,
  });
  return {
    account: values.connectedAccountId,
    return_url: `${joinUrl(values.baseUrl, STRIPE_ONBOARDING_RETURN_URL)}?${returnParams}`,
    refresh_url: `${joinUrl(values.baseUrl, STRIPE_ONBOARDING_REFRESH_URL)}?${refreshParams}`,
    type: 'account_onboarding',
  };
}
