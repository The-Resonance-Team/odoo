// Pure port of l10n_ec's company helper
// (addons/l10n_ec/models/res_company.py:9-11).

export interface EcLocalizationFacts {
  /** res.company.chart_template. */
  readonly chartTemplate: string | null | undefined;
  /** account_fiscal_country_id.code. */
  readonly fiscalCountryCode: string | null | undefined;
}

/**
 * _localization_use_documents (res_company.py:9-11): Ecuador uses LATAM documents when the EC chart
 * is installed, the fiscal country is Ecuador, or the base localization says
 * so (the base returns false; a caller with another localization composes its
 * own result through baseResult).
 */
export function ecLocalizationUseDocuments(
  facts: EcLocalizationFacts,
  baseResult = false,
): boolean {
  return facts.chartTemplate === 'ec' || facts.fiscalCountryCode === 'EC' || baseResult;
}
