/**
 * Whether a company country code is Bahrain.
 *
 * Ports `PosOrder.isBHCompany`
 * (odoo-old/addons/l10n_bh_pos/static/src/overrides/models/pos_order.js:4-8).
 * The JS compares `this.company.country_id?.code === "BH"`, so a missing
 * country is not Bahrain and the comparison is exact (case and whitespace
 * sensitive).
 */
export function isBhCompany(countryCode: string | null | undefined): boolean {
  return countryCode === 'BH';
}

/**
 * Extend the POS partner field list for Bahrain companies.
 *
 * Ports `res.partner._load_pos_data_fields`
 * (odoo-old/addons/l10n_bh_pos/models/res_partner.py:7-12): when the current
 * company's country is Bahrain, `commercial_partner_id` is appended to the
 * fields the POS loads for partners. Odoo writes
 * `fields += ['commercial_partner_id']`, so the append is unconditional (a
 * field already present is duplicated) and the incoming order is kept. The
 * input array is not mutated; a new array is returned.
 *
 * The base list this extends is
 * odoo-old/addons/point_of_sale/models/res_partner.py:67-73.
 */
export function posDataFields(
  fields: readonly string[],
  companyCountryCode: string | null | undefined,
): string[] {
  const result = [...fields];
  if (isBhCompany(companyCountryCode)) {
    result.push('commercial_partner_id');
  }
  return result;
}
