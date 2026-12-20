/**
 * The res.company fields l10n_au adds.
 *
 * Source: l10n_au/models/res_company.py:7-8. They are storage fields with no
 * compute or constraint, so there is no behavior to port; this descriptor
 * list keeps the names, types and labels in the compatibility ledger rather
 * than inventing a function.
 */
export interface AuCompanyField {
  /** Odoo field name (the Prisma column is the camelCase form). */
  readonly name: string;
  readonly type: 'boolean' | 'char';
  readonly label: string;
  readonly help: string;
}

export const AU_COMPANY_FIELDS: readonly AuCompanyField[] = [
  {
    name: 'l10n_au_is_gst_registered',
    type: 'boolean',
    label: 'Australia GST registered',
    help: 'Enable if your company is registered for GST.',
  },
  {
    name: 'l10n_au_trading_name',
    type: 'char',
    label: 'Trading Name',
    help: 'The trading name of the company.',
  },
];
