/**
 * Public Australia localization entry point: the chart/tax/tag bundle, chart
 * template defaults, ABA account-number detection, the DGST balancing and
 * invoice-report decisions, pure tax helpers, the res.company fields and the
 * ten BAS tax report structures. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  AU_ACCOUNTS,
  AU_ACCOUNT_TAGS,
  AU_COUNTS,
  AU_DEPRECIATION_MODELS,
  AU_FISCAL_POSITIONS,
  AU_PROVENANCE,
  AU_TAXES,
  AU_TAX_GROUPS,
  AU_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  AuAccountBundleRow,
  AuAccountTagBundleRow,
  AuBundleCounts,
  AuDepreciationModelBundleRow,
  AuFiscalPositionBundleRow,
  AuRepartitionBundleRow,
  AuTaxBundleRow,
  AuTaxGroupBundleRow,
  AuTranslatedText,
} from './lib/bundle';

export { AU_COMPANY_FIELDS } from './lib/company';
export type { AuCompanyField } from './lib/company';

export { AuDataError } from './lib/errors';
export type { AuDataErrorCode } from './lib/errors';

export { auChartTemplateDefaults } from './lib/template-defaults';
export type {
  AuChartTemplateDefaults,
  AuTemplateDefaultValue,
  AuTemplateFieldValues,
  AuTemplateRefModel,
} from './lib/template-defaults';

export { AU_DGST_TAG_XMLID, auAccountTagByXmlid, auAccountTagXmlids } from './lib/tags';

export {
  auTaxAccountClosure,
  auTaxAlternativeLinks,
  auTaxChildrenLinks,
  auTaxesForFiscalPosition,
  auTaxTagNames,
} from './lib/taxes';
export type { AuTaxAlternativeLink, AuTaxChildrenLink } from './lib/taxes';

export { retrieveAuAccountType } from './lib/bank-account';

export { AU_DGST_ACCOUNT_TAG_XMLID, dgstBalancingAccountId } from './lib/dgst';
export type { AuDgstBalancingInput } from './lib/dgst';

export { AU_INVOICE_REPORT, invoiceReportName } from './lib/invoice-report';

export {
  AU_TAX_REPORTS,
  auAllReportTaxTagNames,
  auReportAccountCodePrefixes,
  auReportAggregationLineCodes,
  auReportByXmlid,
  auReportExpression,
  auReportLineByCode,
  auReportTaxTagNames,
} from './lib/report';
export type {
  AuBasReport,
  AuReportColumn,
  AuReportCounts,
  AuReportExpression,
  AuReportFoldability,
  AuReportHeader,
  AuReportLine,
  AuReportReferences,
  AuTaxReportBundle,
} from './lib/report';
