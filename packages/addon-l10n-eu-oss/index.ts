/**
 * Public EU OSS (One Stop Shop) entry point: the pure maps and decisions of
 * Odoo 20's `l10n_eu_oss`. Implementation is private under `lib/`
 * (packages/README.md). `docs/diff/l10n-eu-oss.md` maps every method to ported,
 * gap or out of scope.
 */

export { formatTaxRate } from './lib/rate';
export { EU_TAX_MAP, euOssTaxRate, euTaxMapKey } from './lib/tax-map';
export {
  EMPTY_OSS_TAG_XML_IDS,
  EU_TAG_MAP,
  OSS_REPARTITION_TAG_KEYS,
  OSS_TAG_XML_ID,
  ossTagMapping,
  ossTagXmlIds,
} from './lib/tag-map';
export type { OssRepartitionTagIds, OssRepartitionTagKey, OssTagXmlIds } from './lib/tag-map';
export {
  EU_ACCOUNT_MAP,
  ossAccountCode,
  ossAccountName,
  ossAccountValues,
  ossTaxAccountXmlId,
} from './lib/account-map';
export type { OssAccountValues, OssAccountValuesInput } from './lib/account-map';
export { EU_FIELD_MAP, countrySpecificTaxFields } from './lib/field-map';
export {
  EU_COUNTRY_CODES,
  EUROPE_COUNTRY_GROUP_XML_ID,
  countryFromVat,
  isEuropeanCountry,
  ossCompany,
  ossDestinationCountries,
} from './lib/company';
export type { CompanyAncestor } from './lib/company';
export {
  EU_VAT_COUNTRY_GROUP_XML_ID,
  bumpedSequence,
  isEuB2bFiscalPosition,
  isEuB2cFiscalPosition,
  isOssFiscalPosition,
  ossFiscalPositionName,
  ossFiscalPositionSequence,
} from './lib/fiscal-position';
export type {
  EuFiscalPositionFlags,
  OssSequenceBump,
  OssSequenceDecision,
  OssSequenceInput,
} from './lib/fiscal-position';
export {
  foreignTaxCopyName,
  foreignTaxName,
  ossTaxDescription,
  ossTaxGroupName,
  ossTaxGroupXmlId,
  ossTaxPlan,
} from './lib/tax-naming';
export type { OssTaxPlan, OssTaxPlanInput } from './lib/tax-naming';
export { ossRepartitionLines } from './lib/repartition';
export type {
  OssRepartitionLine,
  RepartitionDocumentType,
  RepartitionType,
} from './lib/repartition';
export { isOssDomesticTax, isOssTaxGroupXmlId } from './lib/tax-selection';
export type { DomesticTaxFlags } from './lib/tax-selection';
export { EU_IMPORT_TAG, OSS_MODULE, OSS_TAG, OSS_UNINSTALL_MODELS } from './lib/records';
export type { AccountTagDefinition } from './lib/records';
