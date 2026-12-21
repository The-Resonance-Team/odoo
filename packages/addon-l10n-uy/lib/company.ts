/**
 * res.company localization decisions of l10n_uy.
 * Source: addons/l10n_uy/models/res_company.py:6-11.
 */

/** The company values `_localization_use_documents` reads. */
export interface UyCompanyLocalizationValues {
  readonly chartTemplate: string | null;
  readonly accountFiscalCountryCode: string | null;
}

/**
 * `_localization_use_documents` (res_company.py:8-11): Uruguayan documents
 * are used when the chart template is `uy`, when the fiscal country is
 * Uruguay, or when the super implementation says so. The super
 * implementation (l10n_latam_invoice_document res_company.py:9-13) returns
 * False, so the port has no third branch.
 */
export function localizationUseDocuments(values: UyCompanyLocalizationValues): boolean {
  return values.chartTemplate === 'uy' || values.accountFiscalCountryCode === 'UY';
}
