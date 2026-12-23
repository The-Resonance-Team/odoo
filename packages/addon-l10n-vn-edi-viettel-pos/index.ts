/**
 * Public entry point of the Vietnam POS e-invoicing port
 * (`l10n_vn_edi_viettel_pos`). Implementation is private under lib/
 * (packages/README.md).
 *
 * The package ports pure, DB-free behavior only: POS data mapping, invoice
 * values, validation and UI decisions. ORM fields, recordsets, HTTP calls,
 * assets and translations are out of scope; see
 * docs/diff/l10n-vn-edi-viettel-pos.md.
 */

export type {
  BuyerInfo,
  InvoiceVals,
  PosDataRecord,
  PosDomain,
  PosDomainLeaf,
  PosSymbolRecord,
  PosSymbolRef,
  SinvoiceAttachment,
  SinvoiceJsonValues,
} from './lib/types';

export {
  AUTO_SEND_TO_SINVOICE_DEFAULT,
  applyPosConfigSymbolData,
  computePosSymbol,
} from './lib/pos-config';
export type { PosConfigDataValues, PosSymbolComputeValues } from './lib/pos-config';

export { applyPosSessionDefaultCustomer } from './lib/pos-session';
export type { PosSessionDataValues } from './lib/pos-session';

export { posPartnerDomain, walkInCustomerUnlinkError } from './lib/pos-partner';
export type {
  PosDomainOr,
  PosPartnerDomainValues,
  WalkInCustomerUnlinkValues,
} from './lib/pos-partner';

export {
  hasSinvoicePdf,
  posOrderInvoiceContext,
  preparePosInvoiceVals,
  setupVnPosOrder,
} from './lib/pos-order';
export type {
  PosOrderInvoiceContext,
  PosOrderInvoiceContextValues,
  PosOrderSetupResult,
  PosOrderSetupValues,
  PreparePosInvoiceValsValues,
  SinvoicePdfValues,
} from './lib/pos-order';

export {
  applyPosBuyerInformation,
  posInvoiceLegalDocuments,
  sinvoiceFetchFilesStateError,
} from './lib/account-move';
export type {
  InvoiceLegalDocumentsValues,
  LegalDocument,
  PosBuyerInformationValues,
} from './lib/account-move';

export {
  finalizeValidationError,
  invoiceButtonCommandName,
  invoiceButtonDisabled,
  isVietnamCompany,
  orderValidationError,
  refundOrderToInvoice,
  shouldDownloadInvoice,
  shouldFetchInvoiceFiles,
  shouldInvoiceRefund,
  shouldPromptRefundReason,
} from './lib/pos-frontend';
export type {
  FetchInvoiceFilesValues,
  FinalizeValidationValues,
  InvoiceButtonCommandValues,
  InvoiceButtonDisabledValues,
  OrderValidationValues,
  PosAlertDialog,
  PromptRefundReasonValues,
  ShouldDownloadInvoiceValues,
  ShouldInvoiceRefundValues,
} from './lib/pos-frontend';
