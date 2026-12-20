/**
 * Public Uruguay localization entry point: chart/tax bundle, chart-template
 * defaults, tax report structure and the pure document and identifier
 * decisions. Implementation is private under lib/ (packages/README.md).
 */
export {
  UY_ACCOUNTS,
  UY_DEPRECIATION_MODELS,
  UY_DOCUMENT_TYPES,
  UY_FISCAL_POSITIONS,
  UY_TAG_NAMES,
  UY_TAXES,
  UY_TAX_GROUPS,
} from './lib/bundle';
export type {
  UyAccountBundleRow,
  UyDepreciationModelBundleRow,
  UyDocumentTypeBundleRow,
  UyFiscalPositionBundleRow,
  UyRepartitionBundleRow,
  UyTaxBundleRow,
  UyTaxGroupBundleRow,
  UyTranslatedText,
} from './lib/bundle';

export { uyTaxAccountClosure } from './lib/closure';

export { UyError } from './lib/errors';
export type { UyErrorCode } from './lib/errors';

export { uyChartTemplateDefaults } from './lib/template-defaults';
export type {
  UyChartTemplateDefaults,
  UyTemplateDefaultValue,
  UyTemplateFieldValues,
  UyTemplateRefModel,
} from './lib/template-defaults';

export { localizationUseDocuments } from './lib/company';
export type { UyCompanyLocalizationValues } from './lib/company';

export { UY_TAX_CATEGORIES } from './lib/tax';
export type { UyTaxCategory } from './lib/tax';

export { checkUyVat, splitUyVat, uyRutCheckDigit } from './lib/vat';

export {
  DGI_FOREIGN_COUNTRY_CODES,
  UY_ADDITIONAL_IDENTIFIERS_METADATA,
  portalAdditionalIdentifiersWhitelist,
  uyCiValidate,
  uyNieValidate,
} from './lib/partner-identifiers';
export type {
  UyAdditionalIdentifierMetadata,
  UyPortalWhitelistValues,
} from './lib/partner-identifiers';

export { formatUyDocumentNumber } from './lib/document-types';
export type { UyDocumentNumberType } from './lib/document-types';

export {
  UY_DOC_SUBTYPES,
  uyDocumentsDomain,
  uyDocumentSubtypeCodes,
  uyFormattedSequence,
  uyStartingSequence,
} from './lib/account-move';
export type {
  UyDocumentsDomainValues,
  UyDocumentTypeDomainRow,
  UyDomainTerm,
  UyStartingSequenceValues,
} from './lib/account-move';

export { UY_TAX_REPORT } from './lib/report';
export type {
  UyReportColumn,
  UyReportExpression,
  UyReportFoldability,
  UyReportLine,
  UyReportReferences,
  UyTaxReport,
} from './lib/report';
