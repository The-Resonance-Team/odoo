// Company-level POS decisions for the Saudi Arabia e-invoicing localization.
//
// Source: odoo-old/addons/l10n_sa_edi_pos/models/res_company.py:7-14 and
// static/src/overrides/models/pos_order.js:15-17 (Odoo 20 @ 67611077d3ee).
// The ORM, the POS data loader and the frontend stay in the caller.

/** The country code every Saudi decision keys on. */
export const SA_COUNTRY_CODE = 'SA';

/**
 * `isSACompany` (pos_order.js:15-17): the order's company is in Saudi
 * Arabia. The JS reads `company.country_id?.code`, so a missing country is
 * simply not SA.
 */
export function isSaCompany(countryCode: string | null | undefined): boolean {
  return countryCode === SA_COUNTRY_CODE;
}

/**
 * `res.company._load_pos_data_fields` (res_company.py:7-14): the POS always
 * loads the four ZATCA company identification fields on top of the inherited
 * list, regardless of the company's country. Returns a new list.
 */
export function posDataFields(baseFields: readonly string[]): string[] {
  return [
    ...baseFields,
    'l10n_sa_edi_building_number',
    'l10n_sa_edi_plot_identification',
    'l10n_sa_edi_additional_identification_scheme',
    'l10n_sa_edi_additional_identification_number',
  ];
}
