// Public Malaysian PoS e-invoicing entry point: the pure behavior of Odoo 20's
// l10n_my_edi_pos on top of @odoo/addon-l10n-my-edi. Implementation lives in
// lib/ and is private (packages/README.md). Recordsets, HTTP, views, assets,
// data loading and translations are not ported; docs/diff/l10n-my-edi-pos.md
// maps every method.

export {
  POS_REFERENCE_RE,
  parsePosReference,
  posConsolidatedInvoiceLines,
  splitPosOrdersInLines,
} from './lib/order-lines';
export type { PosOrderLineInput, PosReference } from './lib/order-lines';

export {
  MYINVOIS_STATE_SELECTION,
  POS_CONSOLIDATED_INVOICE_RELATION,
  POS_MYINVOIS_STATE_FIELD,
  SUBMITTED_MYINVOIS_STATES,
  activeConsolidatedInvoice,
  computePosEdiState,
  isSubmittedState,
  linkedOrderCount,
  posOrderDateRange,
} from './lib/pos-order';
export type { ActiveDocumentState } from './lib/pos-order';

export { linkedOrdersAction, posDocumentsAction } from './lib/actions';
export type { ActWindowAction } from './lib/actions';

export {
  CANNOT_INVOICE_REFUND_MESSAGE,
  CONSOLIDATED_ORDER_INVOICE_MESSAGE,
  MISSING_IDENTIFICATION_MESSAGE,
  MISSING_TIN_MESSAGE,
  MUST_INVOICE_REFUND_MESSAGE,
  posOrderInvoiceError,
  posRefundDetails,
  processOrderRefundDecision,
} from './lib/refunds';
export type {
  PosInvoiceCheckOrder,
  ProcessOrderRefundDecision,
  RefundedOrderSnapshot,
} from './lib/refunds';

export {
  baseLineShouldBeNegated,
  isPosConsolidatedInvoice,
  isPosConsolidatedInvoiceRefund,
} from './lib/document';
export { posFrontendWritableFields } from './lib/partner';
export {
  isMalaysianCompany,
  parsePortalAddressFormData,
  portalAddressFormValues,
  validatePortalAddressValues,
} from './lib/portal';
export type {
  PortalAddressValidation,
  PortalAddressValidationInput,
  PortalAddressValues,
} from './lib/portal';

export {
  filterSinglyInvoiced,
  noOrderToConsolidateError,
  posConsolidatedInvoiceBatches,
  posConsolidationCandidateDomain,
} from './lib/consolidation';
export type { PosConfigSnapshot, PosConsolidatedInvoiceValues } from './lib/consolidation';

export {
  consolidatedInvoiceConfigValues,
  consolidatedMonetaryTotalValues,
  generalPublicCustomerDomain,
  posDocumentMonetaryTotalValues,
  posPaidAmounts,
} from './lib/consolidated-values';
export type {
  ConsolidatedInvoiceConfigInput,
  ConsolidatedInvoiceConfigValues,
  PaidAmounts,
  PosPaidOrder,
} from './lib/consolidated-values';

export {
  consolidatedAddressNode,
  consolidatedPartyNode,
  posCountrySubentityCode,
} from './lib/consolidated-parties';
export type {
  ConsolidatedAddressNode,
  ConsolidatedAddressSnapshot,
  ConsolidatedPartyIdentification,
  ConsolidatedPartyNode,
  ConsolidatedPartySnapshot,
} from './lib/consolidated-parties';

export {
  consolidateBaseLines,
  consolidatedGrossSubtotalAndDiscount,
  consolidatedItemNode,
  consolidatedItemPriceExtension,
} from './lib/consolidated-lines';
export type {
  BaseLineForConsolidation,
  ConsolidatedBaseLine,
  ConsolidatedOrderBaseLines,
  GrossSubtotalAndDiscountValues,
} from './lib/consolidated-lines';

export { consolidatedHeaderNodes } from './lib/consolidated-header';
export type { ConsolidatedHeaderBaseLine, ConsolidatedHeaderNode } from './lib/consolidated-header';

export {
  consolidatedTaxGrouping,
  consolidatedTotalGrouping,
  posPayableAmount,
} from './lib/consolidated-monetary';
export type {
  ConsolidatedTaxGroupingKey,
  ConsolidatedTaxSnapshot,
  PosMonetaryTotalOverride,
} from './lib/consolidated-monetary';
