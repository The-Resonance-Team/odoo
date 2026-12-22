// Pure ZATCA company decisions and field lists.
// Source: odoo-old/addons/l10n_sa_edi/models/res_company.py
//   write                          :29-42
//   _get_company_address_field_names :44-47
//   _l10n_sa_edi_inverse_building_number :49-51
//   _l10n_sa_edi_inverse_plot_identification :53-55
//   _l10n_sa_get_csr_invoice_type  :57-67
//   _l10n_sa_check_organization_unit :69-78
// and odoo-old/addons/l10n_sa_edi/models/res_partner.py:54-71.
// The certificate reset and journal message posting of `write` are ORM side
// effects, left to the caller.

/** The API modes of res.company.l10n_sa_api_mode (res_company.py:17-21). */
export const ZATCA_API_MODES = ['sandbox', 'preprod', 'prod'] as const;

export type ZatcaApiMode = (typeof ZATCA_API_MODES)[number];

/**
 * res_company.write guard (res_company.py:30-36): production cannot be left
 * once an invoice was submitted in production. Returns the refusal message,
 * or null when the change is allowed.
 */
export function apiModeChangeError(input: {
  readonly currentMode: string;
  readonly newMode: string;
  readonly isProduction: boolean;
}): string | null {
  if (input.currentMode === 'prod' && input.newMode !== 'prod' && input.isProduction) {
    return 'ZATCA API Mode cannot be changed after an invoice has been successfully submitted under the Production Mode.';
  }
  return null;
}

/** The ZATCA address fields a company adds to the address field names (res_company.py:44-47). */
export const COMPANY_ADDRESS_FIELD_NAMES = [
  'l10n_sa_edi_building_number',
  'l10n_sa_edi_plot_identification',
] as const;

/** The company-to-partner address writes of the inverse methods (res_company.py:49-55). */
export const COMPANY_ADDRESS_TO_PARTNER = {
  l10n_sa_edi_building_number: 'l10n_sa_edi_building_number',
  l10n_sa_edi_plot_identification: 'l10n_sa_edi_plot_identification',
} as const;

/** Additional commercial fields of the Saudi partner (res_partner.py:54-58). */
export const PARTNER_COMMERCIAL_FIELDS = [
  'l10n_sa_edi_building_number',
  'l10n_sa_edi_plot_identification',
  'l10n_sa_edi_additional_identification_scheme',
  'l10n_sa_edi_additional_identification_number',
] as const;

/** Additional address fields of the Saudi partner (res_partner.py:60-62). */
export const PARTNER_ADDRESS_FIELDS = [
  'l10n_sa_edi_building_number',
  'l10n_sa_edi_plot_identification',
] as const;

/** Additional frontend-writable fields of the Saudi partner (res_partner.py:64-71). */
export const PARTNER_FRONTEND_WRITABLE_FIELDS = [
  'l10n_sa_edi_building_number',
  'l10n_sa_edi_plot_identification',
  'l10n_sa_edi_additional_identification_scheme',
  'l10n_sa_edi_additional_identification_number',
] as const;
