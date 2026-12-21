/**
 * Public Martinique localization entry point.
 *
 * l10n_mq is a manifest-only addon: it declares Martinique as its country and
 * installs the French chart. The pure behavior ported here is the `mq` chart
 * template from its l10n_fr_account dependency plus the French overseas
 * helpers that decide with Martinique's country data. Implementation is
 * private under lib/ (packages/README.md).
 */
export { MQ_MODULE_MANIFEST } from './lib/manifest';
export type { MqModuleManifest } from './lib/manifest';

export {
  MQ_CODE_DIGITS,
  MQ_TEMPLATE_CODE,
  MQ_TEMPLATE_PARENT,
  MQ_TEMPLATE_PARENTS,
  accountTagTemplateCode,
  mqChartTemplateData,
  mqFiscalCountry,
  mqParentTemplateChain,
  padTemplateAccountCode,
  parentTemplateChain,
} from './lib/chart-template';
export type { MqChartTemplateData, MqFiscalCountry } from './lib/chart-template';

export {
  DOM_TOM_COUNTRY_GROUP,
  FRANCE_COUNTRY_CODES,
  FR_MC_DROM_COUNTRY_GROUP,
  MQ_COUNTRY,
  countryGroupCodes,
  isAccountingUnalterable,
  isDomTomCountry,
  isFranceCountry,
} from './lib/country';
export type { CountryFacts, CountryGroupFacts } from './lib/country';

export { companyLegalData, computeHasVat, sirenFromVat } from './lib/fec';
export type { CompanyLegalDataInput } from './lib/fec';

export {
  FR_MC_DROM_DOMESTIC_FISCAL_POSITION,
  MQ_DOMESTIC_FISCAL_POSITION,
  mqDomesticFiscalPositions,
} from './lib/fiscal-position';
export type { FiscalPositionTemplateRow, TranslatedText } from './lib/fiscal-position';
