/**
 * Public Saudi Arabia localization entry point.
 *
 * Pure, DB-free behavior of Odoo 20's l10n_sa: chart/tax deployment data,
 * chart-template defaults, ZATCA QR and adjustment reasons, invoice decisions,
 * partner identifiers, the attachment guard and the tax report structures.
 * Implementation is private under lib/ (packages/README.md).
 */
export { SaError } from './lib/errors';
export type { SaErrorCode, SaErrorKind } from './lib/errors';

export {
  SA_ACCOUNTS,
  SA_CHART_DATA,
  SA_COUNTRIES,
  SA_DEPRECIATION_MODELS,
  SA_FISCAL_POSITIONS,
  SA_PAPERFORMATS,
  SA_TAXES,
  SA_TAX_GROUPS,
  saTaxTagNames,
} from './lib/chart-data';
export type {
  SaAccountBundleRow,
  SaChartCounts,
  SaChartData,
  SaCountryBundleRow,
  SaDepreciationModelBundleRow,
  SaFiscalPositionBundleRow,
  SaPaperformatBundleRow,
  SaRepartitionBundleRow,
  SaTaxBundleRow,
  SaTaxGroupBundleRow,
  SaTranslatedText,
} from './lib/chart-data';

export { saChartTemplateDefaults, saTemplateSchemaGaps } from './lib/template-defaults';
export type {
  SaChartTemplateDefaults,
  SaTemplateDefaultValue,
  SaTemplateFieldValues,
  SaTemplateRefModel,
} from './lib/template-defaults';

export {
  COMPANY_SCHEMES,
  SA_ADDITIONAL_IDENTIFIERS_METADATA,
  assertSingleSaIdentifier,
  filterAvailableSaMetadata,
  getAllAdditionalIdentifiersMetadata,
  isCompanyFromIdentifiers,
  isVoidIdentifier,
  normalizeIdentifier,
  populateSaTinFromVat,
  tinFromVat,
} from './lib/partner-identifiers';
export type {
  SaAdditionalIdentifiers,
  SaIdentifierMetadata,
  SaIdentifierMetadataMap,
} from './lib/partner-identifiers';

export {
  ADJUSTMENT_REASONS,
  buildZatcaPhase1Qr,
  computeQrCodeStr,
  defaultShowL10nSaReason,
  encodeQrField,
  isPhase1Applicable,
  isoFormatAsiaRiyadhDate,
} from './lib/zatca';
export type {
  ZatcaAdjustmentReason,
  ZatcaPhase1Applicability,
  ZatcaQrInput,
  ZatcaTotals,
} from './lib/zatca';

export {
  computeInvoiceType,
  computeShowDeliveryDate,
  computeShowL10nSaReason,
  formatConfirmationDatetimeInRiyadh,
  gccInvoiceTitle,
  getL10nSaTotals,
  invoiceReportXmlid,
  isPhase1ApplicableForMove,
  isZatcaLegal,
  normalizeConfirmationDatetime,
  postWriteValues,
  renormalizeOnInvoiceDateWrite,
} from './lib/account-move';
export type { InvoiceTypeInput, SaInvoiceType, SaMoveType, SaTime } from './lib/account-move';

export { getDiscountAmount } from './lib/account-move-line';
export type { MoveLineDiscountInput } from './lib/account-move-line';

export {
  invoicePdfMoveResIds,
  postedPdfMovesToCheck,
  postedPdfUnlinkErrorMessage,
  restrictedPostedPdfMoves,
} from './lib/ir-attachment';
export type { IrAttachmentLike, SaMoveLike } from './lib/ir-attachment';

export { debitNoteValues, reversalValues } from './lib/wizards';

export {
  SA_TAX_REPORTS,
  SA_VAT_REPORT,
  SA_WITHHOLDING_REPORT,
  aggregationLineCodesOfExpression,
  missingReportLineCodes,
  missingTaxTags,
  saReportAggregationLineCodes,
  saReportTaxTagNames,
  taxTagNameOfExpression,
} from './lib/tax-report';
export type {
  SaReportColumn,
  SaReportExpression,
  SaReportFoldability,
  SaReportLine,
  SaTaxReport,
} from './lib/tax-report';
