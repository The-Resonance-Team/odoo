// Pure port of the Chile company helper.
//
// Source: odoo-old/addons/l10n_cl/models/res_company.py:12-15.

export interface LocalizationUseDocumentsInput {
  /** `res.company.chart_template`, null when no chart is installed. */
  readonly chartTemplate: string | null;
  /** `res.company.account_fiscal_country_id.code`. */
  readonly fiscalCountryCode: string | null;
  /**
   * `super()._localization_use_documents()`. The base implementation belongs
   * to account's chart template code, which this package does not port; it
   * defaults to false here.
   */
  readonly baseResult?: boolean;
}

/**
 * `_localization_use_documents` (res_company.py:12-15): a company uses
 * documents when it has the Chile chart template, its fiscal country is
 * Chile, or the base implementation says so.
 */
export function localizationUseDocuments(input: LocalizationUseDocumentsInput): boolean {
  return (
    input.chartTemplate === 'cl' || input.fiscalCountryCode === 'CL' || (input.baseResult ?? false)
  );
}
