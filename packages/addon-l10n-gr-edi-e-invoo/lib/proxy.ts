/**
 * IAP proxy configuration for the Greek e-invoicing provider.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo/models/account_edi_proxy_user.py`.
 */
import { greekVatCompact } from './vat';

/** Default production endpoint (account_edi_proxy_user.py:7). */
export const L10N_GR_EDI_DEFAULT_IAP_ENDPOINT = 'https://l10n-gr-edi.api.odoo.com';
/** Default test endpoint (account_edi_proxy_user.py:8). */
export const L10N_GR_EDI_DEFAULT_IAP_TEST_ENDPOINT = 'https://l10n-gr-edi.test.odoo.com';
/** System parameter overriding the test endpoint (account_edi_proxy_user.py:9). */
export const L10N_GR_EDI_IAP_ENDPOINT_PARAM = 'l10n_gr_edi.iap_endpoint';
/** Route prefix of the proxy API (account_edi_proxy_user.py:10). */
export const L10N_GR_EDI_IAP_ROUTE_PREFIX = '/api/l10n_gr_edi/1';
/** `proxy_type` of the Greek proxy user (account_edi_proxy_user.py:11). */
export const L10N_GR_EDI_PROXY_TYPE = 'l10n_gr_edi';

/** URLs the Greek proxy type uses per environment. */
export interface ProxyUrls {
  prod: string;
  test: string;
  demo: false;
}

/**
 * URLs the Greek proxy type uses per environment.
 *
 * Odoo 20 `account_edi_proxy_user.py:27-35` (`_get_proxy_urls`): the
 * `l10n_gr_edi.iap_endpoint` parameter overrides only the test URL (trailing
 * slashes stripped); production is fixed and there is no demo URL. Odoo
 * merges this entry into the URLs of the other proxy types; only the Greek
 * entry is returned here.
 */
export function proxyUrls(endpointOverride?: string | null): ProxyUrls {
  return {
    prod: L10N_GR_EDI_DEFAULT_IAP_ENDPOINT,
    test: (endpointOverride || L10N_GR_EDI_DEFAULT_IAP_TEST_ENDPOINT).replace(/\/+$/, ''),
    demo: false,
  };
}

/** Result of resolving the proxy identification: Odoo raises or returns. */
export type ProxyIdentification =
  | { ok: true; identification: string }
  | { ok: false; message: string; buttonText: string };

/**
 * Identification sent to the proxy for a company.
 *
 * Odoo 20 `account_edi_proxy_user.py:37-49` (`_get_proxy_identification`):
 * without a VAT it raises a `RedirectWarning` asking to fill the company VAT
 * and pointing at the company form; otherwise the Greek VAT is compacted.
 * `hasVat` is Odoo's computed `company.has_vat` and the action record is
 * reduced to its button text.
 */
export function proxyIdentification(input: {
  hasVat: boolean;
  vat?: string | null;
  companyName: string;
}): ProxyIdentification {
  if (!input.hasVat) {
    return {
      ok: false,
      message: `Please fill the VAT number of company "${input.companyName}" before sending electronic invoices.`,
      buttonText: 'Go to company',
    };
  }
  return { ok: true, identification: greekVatCompact(input.vat) };
}

/**
 * URL of one proxy route.
 *
 * Odoo 20 `account_edi_proxy_user.py:51-56` (`_l10n_gr_edi_proxy_request`):
 * `f"{server_url}{ROUTE_PREFIX}/{route}"`. The HTTP request and the `lang`
 * parameter are not ported.
 */
export function proxyRequestUrl(serverUrl: string, route: string): string {
  return `${serverUrl}${L10N_GR_EDI_IAP_ROUTE_PREFIX}/${route}`;
}
