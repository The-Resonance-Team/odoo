// Mauritius tax groups (l10n_mu_account data/template/account.tax.group-mu.csv).
//
// The two rows are the VAT 15% and VAT 0% groups, both declaring Mauritius as
// their country (country_id ref base.mu). Odoo's account.tax.group has no
// company column in this CSV; the company comes from the load context and is
// ORM work, out of scope.
//
// The English msgid is kept; translated variants (i18n/fr.po) are
// display-time and out of scope.

export interface MuTaxGroupBundleRow {
  readonly xmlid: string;
  /** English source text of the translated name field. */
  readonly name: string;
  /** ISO code of the country_id ref (base.mu). */
  readonly countryCode: string;
}

export const MU_TAX_GROUPS: readonly MuTaxGroupBundleRow[] = [
  { xmlid: 'mu_tax_group_vat_15', name: 'VAT 15%', countryCode: 'MU' },
  { xmlid: 'mu_tax_group_vat_0', name: 'VAT 0%', countryCode: 'MU' },
];
