// Installed payment providers domain of the website settings.
// Source: Odoo 20 addons/website_payment/models/res_config_settings.py:16-22
// (`_get_installed_providers_domain`).

import { andDomains, type Domain } from './domain';

/**
 * The website clause of the domain: `['|', ('website_id', '=', False),
 * ('website_id', '=', self.website_id.id)]`.
 *
 * `website_id.id` is False on an empty recordset; it stays `false` here as in
 * Odoo.
 */
export function websiteIdDomain(websiteId: number | null): Domain {
  return ['|', ['website_id', '=', false], ['website_id', '=', websiteId ?? false]];
}

/**
 * Restrict the installed providers domain to the current website.
 *
 * Odoo `_get_installed_providers_domain` (res_config_settings.py:16-22):
 * `Domain.AND([super domain, website clause])`. The super domain (installed
 * module and company) comes from addon-payment and is supplied by the caller.
 */
export function installedProvidersWebsiteDomain(
  baseDomain: Domain,
  websiteId: number | null,
): Domain {
  return andDomains([baseDomain, websiteIdDomain(websiteId)]);
}
