// Tax groups of Odoo 20 l10n_pa as plain data.
// Source: odoo-old/addons/l10n_pa/data/template/account.tax.group-pa.csv:2-9
// (8 rows). Odoo loads them through the chart template; this module keeps the
// definitions and performs no ORM work.

/** One account.tax.group definition. */
export interface PaTaxGroupRow {
  readonly xmlid: string;
  /** English name (the CSV `name` column). */
  readonly name: string;
  /** Spanish name (the CSV `name@es` column). */
  readonly nameEs: string;
  /** Country of the group: every row references `base.pa`. */
  readonly countryCode: 'PA';
}

/** The 8 tax groups, in CSV order. */
export const PA_TAX_GROUPS: readonly PaTaxGroupRow[] = [
  { xmlid: 'tax_group_7', name: 'ITBMS 7%', nameEs: 'ITBMS 7%', countryCode: 'PA' },
  { xmlid: 'tax_group_10', name: 'ITBMS 10%', nameEs: 'ITBMS 10%', countryCode: 'PA' },
  { xmlid: 'tax_group_15', name: 'ITBMS 15%', nameEs: 'ITBMS 15%', countryCode: 'PA' },
  { xmlid: 'tax_group_exempt', name: 'ITBMS Exempt', nameEs: 'ITBMS Exento', countryCode: 'PA' },
  { xmlid: 'tax_group_0', name: 'ITBMS 0%', nameEs: 'ITBMS 0%', countryCode: 'PA' },
  {
    xmlid: 'tax_group_non_taxable',
    name: 'ITBMS Non-taxable',
    nameEs: 'ITBMS No Gravado',
    countryCode: 'PA',
  },
  { xmlid: 'tax_group_isc', name: 'ISC', nameEs: 'ISC', countryCode: 'PA' },
  {
    xmlid: 'tax_group_oti',
    name: 'Other Taxes and Levies (OTI)',
    nameEs: 'Otras Tasas o Impuestos (OTI)',
    countryCode: 'PA',
  },
];

/** Tax-group lookup by chart-template xmlid. */
export const PA_TAX_GROUPS_BY_XMLID: ReadonlyMap<string, PaTaxGroupRow> = new Map(
  PA_TAX_GROUPS.map((row) => [row.xmlid, row]),
);
