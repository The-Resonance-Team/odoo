// Identification requirements at Spanish e-commerce checkout.
//
// Source: odoo-old/addons/l10n_es_website_sale_id_type/models/res_partner.py:8-32
// (Odoo 20 @ 67611077d3ee).

/**
 * The Spanish VAT-territory (TAI) exclusions checked at res_partner.py:29: the
 * Canary Islands (Las Palmas `GC`, Santa Cruz de Tenerife `TF`), Ceuta and
 * Melilla. They belong to Spain but are extra-comunitario for VAT purposes.
 */
export const ES_TAI_EXCLUDED_STATE_CODES: readonly string[] = ['GC', 'TF', 'CE', 'ME'];

/**
 * `_l10n_es_ecommerce_is_eu_oss_installed` (res_partner.py:8-10): whether the
 * EU One Stop Shop module is installed. Odoo asks the module registry
 * (`'l10n_eu_oss' in ir.module.module._installed()`); the caller passes the
 * installed module names.
 */
export function esIsEuOssInstalled(installedModuleNames: readonly string[]): boolean {
  return installedModuleNames.includes('l10n_eu_oss');
}

export interface IdentificationRequiredInput {
  /** `order_sudo.amount_total`; null/undefined is Odoo's empty recordset (res_partner.py:24). */
  readonly orderAmountTotal?: number | null;
  /** `self.env.company.l10n_es_simplified_invoice_limit` (res_partner.py:24). */
  readonly simplifiedInvoiceLimit: number;
  /** `country_sudo.code`; null/undefined is Odoo's empty recordset (res_partner.py:26). */
  readonly countryCode?: string | null;
  /**
   * `country_sudo.country_group_codes` (res_partner.py:30). In Odoo 20 this is a
   * JSON list of country-group codes (res_country.py), empty when there is none.
   */
  readonly countryGroupCodes?: readonly string[] | null;
  /** `state_sudo.code`; null/undefined is Odoo's empty recordset (res_partner.py:29). */
  readonly stateCode?: string | null;
  /** The result of `esIsEuOssInstalled` (res_partner.py:32). */
  readonly euOssInstalled?: boolean;
}

/**
 * `_l10n_es_ecommerce_identification_required` (res_partner.py:12-32): whether
 * the customer must provide an identifier (VAT or an alternative ES document)
 * to check out.
 *
 * - A missing order, or a total above the simplified-invoice limit, always
 *   requires one (res_partner.py:24-25): a full invoice is issued.
 * - No country is not an identification case (res_partner.py:26-27).
 * - In Spain, only the TAI exclusions do (res_partner.py:28-29).
 * - Outside the EU it is always required; inside the EU only when the EU OSS
 *   module taxes the sale in the customer's country (res_partner.py:30-32).
 */
export function esEcommerceIdentificationRequired(input: IdentificationRequiredInput): boolean {
  if (input.orderAmountTotal == null || input.orderAmountTotal > input.simplifiedInvoiceLimit) {
    return true;
  }
  if (!input.countryCode) {
    return false;
  }
  if (input.countryCode === 'ES') {
    return input.stateCode != null && ES_TAI_EXCLUDED_STATE_CODES.includes(input.stateCode);
  }
  if (!(input.countryGroupCodes ?? []).includes('EU')) {
    return true;
  }
  return Boolean(input.euOssInstalled);
}
