// `payment.link.wizard` pure behavior.
// Source: Odoo 20 addons/payment/wizards/payment_link_wizard.py.

import { generateAccessToken } from './access-token';
import { pythonStr, type PythonScalar } from './python-values';

/** A value accepted by `urlEncodeQuery`. */
export type QueryValue = PythonScalar;

/** `_compute_warning_message`: a negative amount gets a warning. */
export function computeWarningMessage(amount: number): string {
  return amount < 0 ? 'Please set a positive amount.' : '';
}

/** `_compute_company_id`: the related document's company, if it has one. */
export function computeCompanyId(documentCompanyId: number | null | undefined): number | null {
  return documentCompanyId ?? null;
}

/** `_prepare_url`: the website base URL plus the pay route. */
export function prepareUrl(baseUrl: string): string {
  return `${baseUrl}/payment/pay`;
}

/**
 * `_prepare_query_params`: the link parameters. Odoo reads `.id` of each
 * many2one, which is `False` when empty; pass null to reproduce that.
 */
export function prepareQueryParams(options: {
  readonly amount: number;
  readonly accessToken: string;
  readonly currencyId: number | null;
  readonly partnerId: number | null;
  readonly companyId: number | null;
}): Record<string, QueryValue> {
  return {
    amount: options.amount,
    access_token: options.accessToken,
    currency_id: options.currencyId ?? false,
    partner_id: options.partnerId ?? false,
    company_id: options.companyId ?? false,
  };
}

/** `_prepare_access_token`: partner, amount and currency. */
export function prepareAccessToken(
  secret: string,
  partnerId: number | null,
  amount: number,
  currencyId: number | null,
): string {
  return generateAccessToken(secret, [partnerId, amount, currencyId]);
}

/** `_prepare_anchor` base: no anchor. */
export function prepareAnchor(): string {
  return '';
}

/**
 * Python `urllib.parse.quote_plus` for a string: unreserved characters
 * (`A-Za-z0-9_.-~`) stay, a space becomes `+`, everything else is
 * percent-encoded uppercase. `encodeURIComponent` leaves four extra
 * characters (`!'()*`) that Python escapes.
 */
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * Werkzeug `urls.url_encode` for a flat mapping, which is Python
 * `urlencode(doseq=True)`: insertion order, `str()` of the values and
 * `quote_plus` on keys and values.
 */
export function urlEncodeQuery(params: Readonly<Record<string, QueryValue>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(pythonStr(value))}`)
    .join('&');
}

/** `_compute_link`: append the encoded parameters to the URL, keeping an existing query. */
export function buildPaymentLink(
  url: string,
  queryParams: Readonly<Record<string, QueryValue>>,
  anchor = '',
): string {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}${urlEncodeQuery(queryParams)}${anchor}`;
}
