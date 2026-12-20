/**
 * Public Ecuador localization entry point: chart/tax bundle, report structure
 * and the pure behavior ports. Implementation is private under lib/
 * (packages/README.md); docs/diff/l10n-ec.md maps every method to ported, gap
 * or out of scope.
 */
export {
  EC_ACCOUNTS,
  EC_BUNDLE_COUNTS,
  EC_DEPRECIATION_MODELS,
  EC_DOCUMENT_TYPES,
  EC_FISCAL_POSITIONS,
  EC_PROVENANCE,
  EC_SRI_PAYMENTS,
  EC_TAXES,
  EC_TAX_GROUPS,
  EC_TAX_GROUP_TYPE_VALUES,
  EC_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  EcAccountBundleRow,
  EcBundleCounts,
  EcDepreciationModelBundleRow,
  EcDocumentTypeBundleRow,
  EcFiscalPositionBundleRow,
  EcRepartitionBundleRow,
  EcSriPaymentBundleRow,
  EcTaxBundleRow,
  EcTaxGroupBundleRow,
  EcTranslatedText,
} from './lib/bundle';

export {
  EC_REPORT_COUNTS,
  EC_REPORT_PROVENANCE,
  EC_TAX_REPORTS,
  ecReportChildren,
  ecReportTaxTagNames,
  ecTaxReport,
} from './lib/report';
export type {
  EcReportColumn,
  EcReportCounts,
  EcReportExpression,
  EcReportFoldability,
  EcReportLine,
  EcTaxReport,
} from './lib/report';

export {
  EC_IDENTIFICATION_TYPES,
  EC_PARTNER_ID_CODES,
  ecIdentificationType,
  isFinalConsumer,
} from './lib/identification';
export type { EcIdentificationType } from './lib/identification';

export {
  EC_ADDITIONAL_IDENTIFIERS_METADATA,
  ecAdditionalIdentifiersMetadata,
  ecAtsCode,
  ecPortalAdditionalIdentifiersWhitelist,
} from './lib/partner';
export type {
  EcAdditionalIdentifierMetadata,
  EcAtsCodeFacts,
  EcPortalWhitelistFacts,
} from './lib/partner';

export {
  compactEcCedula,
  compactEcVat,
  ecVatValidationMessage,
  isValidEcCedula,
  isValidEcRuc,
  isValidEcVat,
  validateEcCedula,
  validateEcRuc,
} from './lib/validation';
export type {
  EcValidationReason,
  EcValidationResult,
  EcVatValidationFacts,
} from './lib/validation';

export {
  EC_DOCUMENTS_MAPPING,
  ecDocumentDomainTerms,
  ecDocumentsAllowed,
  ecSequenceDocumentTypeFilter,
  formatEcDocumentNumber,
} from './lib/document-types';
export type {
  EcDocumentDomainFacts,
  EcDocumentNumberFacts,
  EcSequenceFilterFacts,
} from './lib/document-types';

export {
  ecFormattedSequence,
  ecSkipFormatDocumentNumber,
  ecStartingSequence,
} from './lib/sequences';
export type {
  EcFormattedSequenceFacts,
  EcSkipFormatFacts,
  EcStartingSequenceFacts,
} from './lib/sequences';

export { ecEmissionAddressDomain, ecRequireEmission } from './lib/journal';
export type { EcRequireEmissionFacts } from './lib/journal';
export { ecLocalizationUseDocuments } from './lib/company';
export type { EcLocalizationFacts } from './lib/company';
export { EC_TAX_GROUP_TYPES, ecTaxGroupTypeLabel } from './lib/tax-groups';
export type { EcTaxGroupType } from './lib/tax-groups';

export {
  ecAccountParentXmlid,
  ecChartTemplateDefaults,
  ecStockLocationValuation,
} from './lib/template-defaults';
export type {
  EcChartTemplateDefaults,
  EcStockLocationFact,
  EcTemplateDefaultValue,
  EcTemplateFieldValues,
  EcTemplateRefModel,
} from './lib/template-defaults';

export { EcUserError } from './lib/errors';
export type { EcErrorCode } from './lib/errors';
export type { EcDomain, EcDomainTerm } from './lib/domain';
