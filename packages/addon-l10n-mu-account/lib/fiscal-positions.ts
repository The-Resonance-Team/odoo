// Mauritius fiscal positions (l10n_mu_account
// data/template/account.fiscal.position-mu.csv).
//
// Two rows: Domestic (sequence 10, country_id base.mu) and Import/Export (EX)
// (sequence 20, no country and no country group). Both auto-apply and neither
// requires a VAT number. The CSV has no active column, so Odoo's field default
// true applies; it has no account mapping columns, so no account_ids pairs are
// defined here.
//
// Loading the positions and their tax links is ORM work, out of scope.

export interface MuFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  /** English source text of the translated name field. */
  readonly name: string;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Odoo field default; the CSV has no active column. */
  readonly active: boolean;
  /** ISO code of the country_id ref, or null when the CSV cell is empty. */
  readonly countryCode: string | null;
  /** country_group_id ref, or null when the CSV cell is empty. */
  readonly countryGroupXmlid: string | null;
}

export const MU_FISCAL_POSITIONS: readonly MuFiscalPositionBundleRow[] = [
  {
    xmlid: 'mu_fp_domestic',
    sequence: 10,
    name: 'Domestic',
    autoApply: true,
    vatRequired: false,
    active: true,
    countryCode: 'MU',
    countryGroupXmlid: null,
  },
  {
    xmlid: 'mu_fp_ex',
    sequence: 20,
    name: 'Import/Export (EX)',
    autoApply: true,
    vatRequired: false,
    active: true,
    countryCode: null,
    countryGroupXmlid: null,
  },
];
