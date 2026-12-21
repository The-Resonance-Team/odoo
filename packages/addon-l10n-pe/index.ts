/**
 * Public Peru localization entry point: chart/tax bundle, partner
 * identification, address and document decisions, EDI tax selections and
 * chart-template defaults. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  PE_ACCOUNTS,
  PE_ASSET_MODELS,
  PE_COUNTS,
  PE_DOCUMENT_TYPES,
  PE_FISCAL_POSITIONS,
  PE_PROVENANCE,
  PE_TAXES,
  PE_TAX_GROUPS,
  peOdooXmlid,
} from './lib/bundle';
export type {
  PeAccountBundleRow,
  PeAssetModelBundleRow,
  PeBundleCounts,
  PeBundleProvenance,
  PeDocumentTypeBundleRow,
  PeFiscalPositionBundleRow,
  PeRepartitionBundleRow,
  PeTaxBundleRow,
  PeTaxGroupBundleRow,
  PeTranslatedText,
} from './lib/bundle';

export {
  PE_DOC_SUBTYPES,
  peDocSubtypeGroup,
  peDocumentType,
  peDocumentTypesByCode,
} from './lib/document-types';

export { peDocumentsDomain } from './lib/document-domain';
export type { PeDocumentDomainInput } from './lib/document-domain';
export type { PeDomainLeaf } from './lib/domain';

export { formatPePurchaseDocumentNumber } from './lib/document-number';
export type { PeDocumentNumberInput, PeFormattedDocumentNumber } from './lib/document-number';

export {
  PE_ADDITIONAL_IDENTIFIERS_METADATA,
  PE_FOREIGN_ID_SUNAT_CODE,
  PE_FOREIGN_VAT_SUNAT_CODE,
  PE_RUC_PREFIXES,
  PE_RUC_SUNAT_CODE,
  PE_SUNAT_CODES,
  TIN_CATEGORIES,
  calcPeDniCheckDigits,
  calcPeRucCheckDigit,
  computePeSunatIdentification,
  isValidPeDni,
  isValidPeRuc,
  peIdentifierLabel,
  portalAdditionalIdentifiersWhitelist,
  validatePeDni,
  validatePeRuc,
} from './lib/identifiers';
export type {
  PeAdditionalIdentifierMetadata,
  PeDniValidation,
  PePreferredIdentifierVals,
  PeRucValidation,
  PeSunatIdentification,
} from './lib/identifiers';

export {
  PE_ADDRESS_FORMAT,
  PE_CITY_CODE_FIELD,
  PE_COUNTRY_CODE,
  PE_DISTRICT_MODEL,
  PE_DISTRICT_ORDER,
  PE_ENFORCE_CITIES,
  onchangePeCity,
  onchangePeDistrict,
  peAddressFormatFieldMapping,
  peFormattingAddressFields,
  peFrontendWritableFields,
  peMandatoryAddressFields,
  pePortalCityDistricts,
  pePortalMandatoryAddressFields,
} from './lib/address';

export { localizationUseDocuments } from './lib/company';

export {
  PE_EDI_ISC_TYPE_FIELD,
  PE_EDI_TAX_CODE_FIELD,
  PE_EDI_TAX_FIELDS,
  PE_EDI_UNECE_CATEGORY_FIELD,
} from './lib/edi-tax';
export type { PeSelectionField, PeSelectionOption } from './lib/edi-tax';

export { PeChartTemplateError, peChartTemplateDefaults } from './lib/chart-template';
export type {
  PeChartTemplateDefaults,
  PeTemplateDefaultValue,
  PeTemplateFieldValues,
  PeTemplateRefModel,
} from './lib/chart-template';
