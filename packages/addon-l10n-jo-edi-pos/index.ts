// Public entry point: pure ports of Odoo 20 l10n_jo_edi_pos (Jordan JoFotara
// e-invoicing in the Point of Sale) behavior. Implementation lives in lib/ and
// is private (packages/README.md). The ORM models, views, data loading, HTTP
// client, static JS dialogs and receipt rendering are not ported;
// docs/diff/l10n-jo-edi-pos.md maps every method to ported, gap or out of scope.

export type {
  JoPosLineRef,
  JoPosPartnerRef,
  JoPosPaymentType,
  JoPosRefundedOrder,
  JoPosState,
  JoPosTaxEntry,
} from './lib/types';

export {
  joPosComputedXmlUrl,
  joPosDownloadGuard,
  joPosInvoiceLinkDecision,
  joPosInvoiceTypeCodeName,
  joPosInvoiceVals,
  joPosIsCashFromJournal,
  joPosIsEdiNeeded,
  joPosIsSingleOrder,
  joPosLoadedFields,
  joPosPaymentMethodCode,
  joPosPaymentType,
  joPosQrOnStateChange,
  joPosScopeCode,
  joPosShouldComputeXml,
  joPosShouldSendOnPaid,
  joPosSubmissionResult,
  joPosTaxPayerTypeCode,
  joPosUuid,
  joPosXmlAttachmentName,
  type JoPosInvoiceValsInput,
  type JoPosSubmissionResult,
} from './lib/codes';

export {
  JO_POS_CURRENCY,
  joPosConfigVals,
  joPosCurrencyName,
  joPosFormatFloat,
  joPosHeaderValues,
  joPosSanitizePhone,
  joPosTaxCategoryCode,
  type JoPosConfigVals,
  type JoPosHeaderInput,
} from './lib/ubl';

export {
  joPosAddressNode,
  joPosAllowanceChargeNode,
  joPosCustomerContactNode,
  joPosLineId,
  joPosLineIdNode,
  joPosLineItemNode,
  joPosLinePriceNode,
  joPosLineQuantityUnitCode,
  joPosMonetaryTotalNode,
  joPosPartyNode,
  joPosPaymentMeansNode,
  joPosSellerSupplierPartyNode,
  type JoPosPartyRole,
} from './lib/nodes';

export {
  joPosDiscountAmount,
  joPosGrossSubtotalAndDiscount,
  joPosShouldEmitTaxTotals,
  joPosSumTaxDetails,
  joPosTaxCategoryNode,
  joPosTaxSubtotalNode,
  joPosTaxTotalNode,
  type JoPosGrossLine,
  type JoPosGrossSubtotalResult,
  type JoPosTaxSubtotalInput,
  type JoPosTaxTotalInput,
} from './lib/totals';

export { joPosBaseLinesEdiIds } from './lib/base-lines';

export {
  joPosErrorNotification,
  joPosFieldErrors,
  joPosSendDecision,
  joPosValidationErrors,
  type JoPosFieldErrorInput,
  type JoPosSendDecision,
} from './lib/validation';

export {
  JO_POS_INVOICE_WARNING,
  joPosFeedbackError,
  joPosInvoiceButtonBlocked,
  joPosQrCodeSrc,
  joPosReceiptHeader,
  joPosReceiptQr,
  joPosReturnReason,
  joPosShouldAskReturnReason,
  joPosShowEdiStatus,
  joPosTicketStatus,
} from './lib/receipt';
