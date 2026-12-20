/**
 * The one pure compute of l10n_pl.l10n_pl_tax_office
 * (models/l10n_pl_tax_office.py:19-21): display_name is "code name".
 *
 * The model's other behavior is storage: `_order = 'code'` (:8) and the unique
 * code constraint (:13-16) belong to the database layer, and the 1400+ tax
 * office rows of data/l10n_pl.l10n_pl_tax_office.csv are reference data.
 */

export interface PlTaxOffice {
  readonly code: string;
  readonly name: string;
}

export function taxOfficeDisplayName(taxOffice: PlTaxOffice): string {
  return `${taxOffice.code} ${taxOffice.name}`;
}
