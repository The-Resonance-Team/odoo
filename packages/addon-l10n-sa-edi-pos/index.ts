// Public entry point: pure ports of Odoo 20 l10n_sa_edi_pos behavior (ZATCA
// e-invoicing for the Point of Sale). Implementation lives in lib/ and is
// private (packages/README.md); docs/diff/l10n-sa-edi-pos.md maps every method
// to ported, gap or out of scope. The ORM models, computes, HTTP client, QWeb
// templates, the POS frontend and the data files are not ported.

export type { EdiState, Id, ZatcaAlertLike } from './lib/types';

export { SA_COUNTRY_CODE, isSaCompany, posDataFields } from './lib/company';

export { ACCEPTED_EDI_STATES, isNotLegal } from './lib/zatca';

export { hasSettleOrDepositLine } from './lib/settle';
export type { SettleLineFlags } from './lib/settle';

export {
  invoicePdfPlan,
  paymentMeansCode,
  posMoveDataWithAlerts,
  qrCodeStr,
  resourceFieldMapping,
} from './lib/account-move';
export type {
  InvoicePdfPlan,
  PaymentMeansInput,
  PosMoveAlerts,
  PosMoveDataInput,
  PosMoveDataRecord,
  QrCodeStrInput,
} from './lib/account-move';

export {
  initialToInvoice,
  isInvoiceMandatoryForSa,
  isSaPosPhase2Applicable,
  isSettleOrDepositOrder,
  isToInvoice,
  orderNeedsInvoice,
  partnerChangeForcesNoInvoice,
  restoreZatcaAfterInvoice,
  saAlerts,
  shouldGenerateQrCode,
  shouldPostZatcaEdi,
  toInvoicePlan,
} from './lib/pos-order';
export type { InvoiceMandatoryInput, SaPosPhase2Input, ToInvoicePlan } from './lib/pos-order';

export {
  companyIdentificationRows,
  notLegalNotice,
  posOrderReceiptPlan,
  printerReceiptConditions,
} from './lib/receipt';
export type {
  NotLegalNotice,
  PrinterReceiptConditions,
  ReceiptIdentificationRow,
  SaCompanyReceiptFields,
  SaReceiptInput,
  SaReceiptPlan,
} from './lib/receipt';

export {
  EDI_ERROR_STATES,
  SETTLEMENT_ERROR_BODY,
  SETTLEMENT_ERROR_TITLE,
  ZATCA_VALIDATION_ERROR_TITLE,
  finalizeValidationPlan,
  invoiceDownloadPlan,
  settlementValidationPlan,
  shouldDownloadInvoice,
  syncAllOrdersContext,
} from './lib/payment-validation';
export type {
  FinalizeValidationInput,
  FinalizeValidationPlan,
  InvoiceDownloadPlan,
  SettlementValidationPlan,
  ValidationDialog,
} from './lib/payment-validation';
