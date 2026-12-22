/**
 * Public Guadeloupe localization entry point.
 *
 * Odoo 20's l10n_gp is a manifest-only addon: it declares Guadeloupe as its
 * country and installs the French chart. The pure behavior ported here is the
 * `gp` chart template from its l10n_fr_account dependency, the country
 * decisions that read Guadeloupe's country data, the French fiscal identifiers
 * and FEC export decision, and the Guadeloupe fiscal position rows.
 * Implementation is private under lib/ (packages/README.md).
 */
export { GP_MODULE_MANIFEST } from './lib/manifest';
export type { GpModuleManifest } from './lib/manifest';

export {
  CHART_TEMPLATE_COUNTRY_FALLBACK,
  GP_CODE_DIGITS,
  GP_TEMPLATE_CODE,
  GP_TEMPLATE_PARENT,
  GP_TEMPLATE_PARENTS,
  accountTagTemplateCode,
  chartTemplateCountryFallback,
  gpChartTemplateData,
  gpFiscalCountry,
  gpParentTemplateChain,
  padTemplateAccountCode,
  parentTemplateChain,
} from './lib/chart-template';
export type { GpChartTemplateData, GpFiscalCountry } from './lib/chart-template';

export {
  DOM_TOM_COUNTRY_GROUP,
  FRANCE_COUNTRY_CODES,
  FR_MC_DROM_COUNTRY_GROUP,
  GP_COUNTRY,
  countryGroupCodes,
  isAccountingUnalterable,
  isDomTomCountry,
  isFranceCountry,
} from './lib/country';
export type { CountryFacts, CountryGroupFacts } from './lib/country';

export { VAT_SIREN_RE, computeHasVat, sirenFromVat } from './lib/fiscal-identifiers';
export { companyLegalData } from './lib/fec';
export type { CompanyLegalDataInput } from './lib/fec';

export {
  FR_MC_DROM_DOMESTIC_FISCAL_POSITION,
  GP_DOMESTIC_FISCAL_POSITION,
  gpDomesticFiscalPositions,
} from './lib/fiscal-position';
export type { FiscalPositionTemplateRow, TranslatedText } from './lib/fiscal-position';
