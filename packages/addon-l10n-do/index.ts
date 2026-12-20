/**
 * Public Dominican Republic localization entry point: chart data, template
 * defaults, DGII identifiers and report structure as pure values.
 * Implementation is private under lib/ (packages/README.md); no ORM loader is
 * ported, so nothing here writes to the database.
 */
export {
  DO_ACCOUNTS,
  DO_COUNTS,
  DO_FISCAL_POSITIONS,
  DO_PROVENANCE,
  DO_TAXES,
  DO_TAX_GROUPS,
  doAccount,
  doTax,
  doTaxAccountClosure,
  doTaxGroup,
  doTaxTagNames,
} from './lib/bundle';
export type {
  DoAccountBundleRow,
  DoBundleCounts,
  DoFiscalPositionAccountLink,
  DoFiscalPositionBundleRow,
  DoRepartitionBundleRow,
  DoTaxBundleRow,
  DoTaxGroupBundleRow,
  DoTranslatedText,
} from './lib/bundle';
export { doChartTemplateDefaults } from './lib/template-defaults';
export type {
  DoChartTemplateDefaults,
  DoTemplateDefaultValue,
  DoTemplateFieldValues,
  DoTemplateRefModel,
} from './lib/template-defaults';
export {
  DO_ADDITIONAL_IDENTIFIERS_METADATA,
  additionalIdentifiersMetadata,
  doRncCheckDigit,
  hasRnc,
  portalAdditionalIdentifiersWhitelist,
  validateDoCedula,
  validateDoRnc,
} from './lib/identifiers';
export type {
  DoIdentifierIssue,
  DoIdentifierMetadata,
  DoIdentifierValidation,
} from './lib/identifiers';
export {
  DO_DOCUMENT_TYPES,
  allowedDocumentTypeXmlids,
  l10nDoDocumentsDomain,
} from './lib/document-types';
export type { DoDocumentMove, DoDocumentType, DoDomainClause } from './lib/document-types';
export {
  DO_ISR_TYPES,
  DO_PAYMENT_TYPES,
  DO_PAYMENT_TYPE_DEFAULT,
  DO_PURCHASE_TYPES,
  DO_PURCHASE_TYPE_DEFAULT,
  doNcf,
} from './lib/dgii';
export type { DoSelectionValue } from './lib/dgii';
export {
  DO_ACCOUNT_TAGS,
  DO_REPORT_COUNTS,
  DO_REPORT_PROVENANCE,
  DO_TAX_REPORT,
  DO_TAX_REPORT_COLUMNS,
  DO_TAX_REPORT_LINES,
  doReportAggregationCodes,
  doReportLineByCode,
  doReportTaxTagNames,
  flattenDoReportLines,
} from './lib/report';
export type {
  DoAccountTag,
  DoReportColumn,
  DoReportCounts,
  DoReportExpression,
  DoReportLine,
  DoReportText,
  DoTaxReport,
} from './lib/report';
