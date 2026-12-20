// Public entry point: pure ports of Odoo 20's l10n_in behavior. Implementation
// lives in lib/ and is private (packages/README.md). ORM loading, views,
// reports, the IAP/GST portal calls and the chart CSV data stay out of scope.

export type { GstStateRef, PanEntityType } from './lib/identity';
export {
  PAN_ENTITY_TYPES,
  TEST_GST_NUMBERS,
  checkVatIn,
  displayPanWarning,
  gstPartnerValues,
  gstStateWarning,
  gstinStateTin,
  isValidPan,
  panEntityType,
  panFromGstin,
  panValidationMessage,
  tanFromGstin,
  vatOnchangePlan,
} from './lib/identity';

export type { GstRegistrationType, GstTaxActivation, GstTreatment } from './lib/gst';
export {
  B2B_GST_TREATMENTS,
  COMMERCIAL_FIELDS_EXTENSION,
  COMPOSITION_TAX_RATES,
  GST_GROUP_REFS,
  GST_REGISTRATION_TYPES,
  GST_TREATMENTS,
  computeGstTreatment,
  computeMoveGstTreatment,
  defaultTaxesForRegistrationType,
  forceRestrictiveAuditTrail,
  gstRegisteredEnabled,
  gstRegistrationTypeFromVat,
  hsnCodeDigit,
  isNoItcTaxName,
  planGstTaxActivation,
  qrCodeFlag,
} from './lib/gst';

export type {
  FiscalStateMove,
  PlaceOfSupplyMove,
  SupplyPartner,
  SupplyState,
} from './lib/place-of-supply';
export {
  computePlaceOfSupply,
  fiscalStateForMove,
  groupMovesByFiscalState,
} from './lib/place-of-supply';

export type { GstrLine, GstrMove, GstrTax, GstrTaxTags, GstrTaxType } from './lib/gstr-types';
export { GSTR_TAG_REFS } from './lib/gstr-types';
export { gstrSections } from './lib/gstr-section';
export { saleGstrSection } from './lib/gstr-sale';
export { purchaseGstrSection } from './lib/gstr-purchase';

export type { OdooDomain, OdooDomainLeaf } from './lib/domains';
export { panEntityPartnerDomain, resellerPartnerDomain } from './lib/domains';

export type { GstinStatusOutcome, GstinStatusResponse } from './lib/gstin-status';
export { GSTIN_STATUS_ERROR, gstinStatusOutcome } from './lib/gstin-status';
export type { InvoiceLabel } from './lib/invoice-label';
export { invoiceLabel } from './lib/invoice-label';
export type { GstSequenceWarning } from './lib/invoice-name';
export { gstSequenceWarning } from './lib/invoice-name';

export type { HsnCodeError, HsnWarningLine } from './lib/hsn';
export {
  INVOICE_HSN_DIGIT_SUFFIXES,
  PRODUCT_HSN_DIGIT_SUFFIXES,
  extractDigits,
  hsnCodeError,
  invalidInvoiceHsnLineIds,
  isHsnShapeValid,
  isServiceHsn,
  productHsnWarning,
} from './lib/hsn';

export type {
  GstTaxType,
  HsnSummary,
  HsnSummaryBaseLine,
  HsnSummaryItem,
  HsnSummaryTax,
} from './lib/hsn-summary';
export { hsnSummary } from './lib/hsn-summary';

export type { GstTagIds, GstTaxDetail } from './lib/tax-details';
export {
  gstLineCode,
  gstReverseChargeForTax,
  gstTaxDetailsByLineCode,
  gstTaxType,
} from './lib/tax-details';

export type { RoundingMethod } from './lib/rounding';
export { floatIsZero, floatRound, jsonFloatRound } from './lib/rounding';

export { shouldGenerateUpiQr, upiPaymentUrl } from './lib/upi';

export type {
  GstPostingIssue,
  SelfInvoiceSubtotal,
  SelfInvoiceTaxGroup,
  SelfInvoiceTaxLine,
  SelfInvoiceTotals,
} from './lib/self-invoice';
export {
  adjustTaxTotalsForSelfInvoice,
  gstPostingIssue,
  startingSequence,
} from './lib/self-invoice';

export type {
  InFiscalPosition,
  InTaxGroup,
  InTemplateDefaultValue,
  InTemplateFieldValues,
  InTemplateRefModel,
} from './lib/chart-template';
export {
  IN_CASH_ROUNDING,
  IN_CHART_TEMPLATES,
  IN_COMPANY_DEFAULTS,
  IN_JOURNALS,
  IN_STATE_TINS,
  IN_TAX_GROUPS,
  inFiscalPositions,
  inFiscalTaxXmlIds,
} from './lib/chart-template';

export {
  adjustmentTypeForMove,
  ediBuyCreditsAllowed,
  filterReportButtons,
  gspProvider,
  inFeatureColumns,
  isFirstTimeSetup,
  onboardingActionDecision,
  paymentRegisterWithhold,
  reversalAdjustmentType,
  showAdjustmentType,
  withholdingJournalId,
} from './lib/settings';
