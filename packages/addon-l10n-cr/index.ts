/**
 * Public Costa Rica localization entry point: chart/tax bundle, template
 * defaults, chart lookups and country helpers.
 * Implementation is private under lib/ (packages/README.md).
 */
export { CrDataError } from './lib/errors';
export type { CrDataErrorCode } from './lib/errors';

export { CR_ACCOUNTS, CR_COUNTS, CR_PROVENANCE, CR_TAXES, CR_TAX_GROUPS } from './lib/bundle';
export type {
  CrAccountBundleRow,
  CrBundleCounts,
  CrProvenance,
  CrRepartitionBundleRow,
  CrTaxBundleRow,
  CrTaxGroupBundleRow,
  CrTranslatedText,
} from './lib/bundle';

export { crChartTemplateDefaults } from './lib/template-defaults';
export type {
  CrChartTemplateDefaults,
  CrTemplateDefaultValue,
  CrTemplateFieldValues,
  CrTemplateRefModel,
} from './lib/template-defaults';

export {
  crAccountByCode,
  crAccountByXmlid,
  crAccountCodeFromXmlid,
  crAccountTaxClosure,
  crAccountXmlidForCode,
  crAccountsByType,
  crTaxByXmlid,
  crTaxesByTypeUse,
  crTaxGroupByXmlid,
  crTaxRepartitionAccountXmlids,
} from './lib/chart';

export { CR_COUNTRY_CODE, CR_FISCAL_COUNTRY_XMLID, isCostaRicaCountryCode } from './lib/company';
