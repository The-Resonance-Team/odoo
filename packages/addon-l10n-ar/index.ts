/**
 * Public Argentina localization entry point: pure l10n_ar behavior and the
 * chart-template bundle.
 *
 * Implementation stays private under lib/ (packages/README.md). Nothing here
 * touches the database or the ORM: every function takes the record values it
 * needs and returns Odoo's result, message or typed error.
 */
export { L10nArError } from './lib/errors';
export type { L10nArErrorCode } from './lib/errors';

export {
  AR_CUIT_PREFIXES,
  cbuCheckDigit,
  compactCbu,
  compactCuit,
  compactDni,
  cuitCheckDigit,
  formatCbu,
  formatCuit,
  formatDni,
  isValidCbu,
  isValidCuit,
  isValidDni,
  validateCbu,
  validateCuit,
  validateDni,
} from './lib/cuit';
export type { ArIdentifierError, ArIdentifierResult } from './lib/cuit';

export {
  AR_AFIP_CODES,
  AR_CUIT_AFIP_CODE,
  AR_FOREIGN_ID_AFIP_CODE,
  AR_SIGD_AFIP_CODE,
  AR_STATE_TO_CI_AFIP_CODE,
} from './lib/afip-codes';

export {
  AR_ADDITIONAL_IDENTIFIERS_METADATA,
  arIdentifierValidation,
  isIdentifierVoid,
  pickPreferredArIdentifier,
} from './lib/partner-identifiers';
export type { ArIdentifierMetadata, ArPreferredIdentifier } from './lib/partner-identifiers';

export {
  AR_COMPANY_VAT_PREFIXES,
  AR_TIN_CATEGORIES,
  afipIdentification,
  formattedVat,
  l10nArIsCompany,
  sanitizeIdNumber,
  stateIdRequirementError,
} from './lib/identification';
export type { AfipIdentification, ArCompanyIdentification } from './lib/identification';

export {
  AR_RESPONSIBILITY_TYPES,
  chartTemplateForResponsibility,
  companyRequiresVat,
  localizationUseDocuments,
  responsibilityByCode,
  responsibilityByXmlid,
  responsibilityForChartTemplate,
  roundingMethodForCountry,
} from './lib/responsibility';
export type { ArResponsibilityType } from './lib/responsibility';

export {
  AR_TRIBUTE_AFIP_CODES,
  AR_VAT_AFIP_CODES,
  isIibbPerceptionTaxGroup,
  isOtherNationalIndTaxGroup,
  isVatAfipCodeNot012,
  isVatTaxGroup,
} from './lib/tax-groups';

export {
  AR_CODES_USED_FOR_INVOICE_AND_REFUND,
  AR_DOCUMENT_TYPE_LETTERS,
  documentNumberParts,
  formatArDocumentNumber,
  formattedSequence,
  includeVat,
  isArRefundInvoice,
  isManualDocumentNumber,
  isTransparencyDocument,
  startingSequence,
} from './lib/document-types';
export type { ArDocumentNumberInput, ArDocumentTypeLetter } from './lib/document-types';

export {
  AFIP_POS_SYSTEMS,
  afipPosSystemValue,
  isArPos,
  journalCodes,
  journalLetter,
  posNumberError,
  purchasePosSystemErrors,
  shortNameForPos,
} from './lib/journal';
export type { AfipPosSystem, JournalCodesDomain } from './lib/journal';

export {
  AFIP_INVOICE_CONCEPTS,
  afipConcept,
  afipServiceDates,
  firstArgentineanInvoiceTaxError,
  foreignVendorDocumentType,
  invoiceReportName,
  missingPartnerResponsibilityWarning,
  movesUseDocumentsError,
  preprintedJournalAlert,
} from './lib/invoice';
export type { AfipInvoiceConcept, ArInvoiceTaxLine } from './lib/invoice';

export {
  floatRoundHalfUp,
  l10nArAmounts,
  l10nArVatLines,
  taxGroupIdsToExcludeForReport,
} from './lib/amounts';
export type {
  ArAmountsAggregations,
  ArAmountsResult,
  ArTaxAggregateRow,
  ArVatExportLine,
} from './lib/amounts';

export {
  commercialFields,
  ensureVat,
  fiscalPositionMatchesResponsibility,
  frontendWritableFields,
  mandatoryBillingAddressFields,
  parentResponsibilityFromContact,
  portalAdditionalIdentifiersWhitelist,
} from './lib/partners';

export {
  AR_CHART_BUNDLE,
  AR_CHART_TEMPLATE_CODES,
  AR_CHART_TEMPLATE_PARENTS,
  AR_CHART_TEMPLATES,
  arChartTemplate,
  arChartTemplateChain,
} from './lib/chart-bundle';
export type {
  ArAccountBundleRow,
  ArChartBundle,
  ArChartTemplateBundle,
  ArChartTemplateCode,
  ArDepreciationModelBundleRow,
  ArFiscalPositionBundleRow,
  ArRepartitionBundleRow,
  ArTaxBundleRow,
  ArTaxGroupBundleRow,
  ArTranslatedText,
} from './lib/chart-bundle';

export {
  AR_CHART_TEMPLATE_METADATA,
  accountParentXmlid,
  accountsDataDescriptions,
  arChartLoadingDefaults,
  arChartTemplateDefaults,
} from './lib/template-defaults';
export type {
  ArChartLoadingDefaults,
  ArChartTemplateDefaults,
  ArChartTemplateMetadata,
  ArTemplateDefaultValue,
  ArTemplateFieldValues,
  ArTemplateRefModel,
} from './lib/template-defaults';
