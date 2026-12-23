/**
 * Public France localization entry point (l10n_fr_account).
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  DOM_TOM_COUNTRY_GROUP_CODE,
  EU_VAT_WITHOUT_MONACO,
  FRANCE_COUNTRY_CODES,
  FR_AND_MC_AND_DROM_COUNTRY_XMLIDS,
  isAccountingUnalterable,
  isDomTomCountry,
  isFranceCountryCode,
  isFrenchCountry,
} from './lib/countries';
export {
  compactIdentifier,
  isValidSiren,
  isValidSiret,
  luhnValid,
  sirenFromVat,
  siretToSiren,
} from './lib/siren';
export {
  computeL10nFrSiren,
  computeL10nFrSiret,
  deduceIdentifiers,
  FrIdentifierError,
  getAllIdentifiers,
  identifierFields,
  isIdentifierVoid,
  normalizeIdentifier,
  preferredRoutingIdentifier,
  sameVatPartnerAfterSiretCheck,
  setAdditionalIdentifier,
} from './lib/partner-identifiers';
export type { AdditionalIdentifiers } from './lib/partner-identifiers';
export { isCompanyFrench, removesShippingFieldGroups, showDeliveryDate } from './lib/account-move';
export { defaultReportFooter } from './lib/document-layout';
export {
  BANK_FEES_RECO_ACCOUNT_DOMAIN,
  BANK_FEES_RECO_ACCOUNT_LIMIT,
  derefAccountTagsTemplateCode,
  FR_ACCOUNT_DEFAULTS,
  FR_ASSO_TEMPLATE,
  FR_CHILD_TEMPLATE_CODES,
  FR_CHILD_TEMPLATES,
  FR_COMP_TEMPLATE,
  FR_JOURNAL_DEFAULTS,
  FR_TEMPLATE,
} from './lib/chart-template';
export type {
  FrChartTemplate,
  FrChildTemplateCode,
  FrTemplateFields,
  FrTemplateRefModel,
  FrTemplateValue,
} from './lib/chart-template';
export {
  FR_ASSO_COMPANY_DEFAULTS,
  FR_COMPANY_DEFAULTS,
  FR_COMPANY_DEFAULTS_BY_TEMPLATE,
  FR_COMP_COMPANY_DEFAULTS,
} from './lib/chart-company-defaults';
export { FR_COMP_ACCOUNT_DEFAULTS } from './lib/chart-asset-accounts';
export { FR_ACCOUNT_TAGS, FR_FISCAL_POSITIONS, FR_TAX_GROUPS } from './lib/chart-data';
export type {
  FrAccountTagRow,
  FrFiscalPositionRow,
  FrTaxGroupRow,
  FrTranslatedText,
} from './lib/chart-data';
export {
  btrimFecChars,
  FEC_HEADER,
  fecDate,
  fecDebitCredit,
  fecInitialPartnerAuxNumber,
  fecLineDebitCredit,
  fecLinePartnerAuxLabel,
  fecLinePartnerAuxNumber,
  fecMoveLineLabel,
  fecPieceDate,
  fecPieceRef,
  formatFecAmount,
  formatFecRow,
  removeTrailingNewline,
  sanitizeFecText,
} from './lib/fec-format';
export type { FecCell, FecControlChars } from './lib/fec-format';
export {
  fecBaseDomain,
  fecCompanyLegalData,
  fecExportTypeOnchange,
  fecExportTypeSuffix,
  fecFileName,
  fecLockDateUpdate,
  fecReportDates,
} from './lib/fec-export';
export type { FecDomainTerm, FecExportType, FecFileResult } from './lib/fec-export';
export {
  FR_TAX_REPORT,
  frReportLine,
  frReportLineByXmlid,
  frShortcutExpressions,
  frTaxTagNames,
} from './lib/tax-report';
export type {
  FrReportColumn,
  FrReportExpression,
  FrReportFoldability,
  FrReportLabel,
  FrReportLine,
  FrReportReferences,
  FrTaxReport,
} from './lib/tax-report';
