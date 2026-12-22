// Public entry point: pure ports of Odoo 20 l10n_jo_edi (Jordan JoFotara
// e-invoicing) behavior. Implementation lives in lib/ and is private
// (packages/README.md). The ORM models, views, reports, HTTP client, QWeb
// templates and data loading are not ported; docs/diff/l10n-jo-edi.md maps
// every method to ported, gap or out of scope.

export type {
  JoBaseLineRef,
  JoCurrency,
  JoDecimalPrecisions,
  JoEdiState,
  JoInvoiceType,
  JoTaxGroupingKey,
  JoTaxPayerType,
} from './lib/types';

export { JO_CURRENCY, JO_MAX_DP } from './lib/precision';

export {
  JO_EDI_STATES,
  joComputedXmlUrl,
  joDraftResetValues,
  joExpectedPaymentJournalType,
  joFieldsToDetach,
  joInvoicePaymentMethodCode,
  joInvoiceReportName,
  joInvoiceScopeCode,
  joInvoiceTaxPayerTypeCode,
  joInvoiceType,
  joInvoiceTypeCode,
  joInvoiceTypeCodeName,
  joInvoiceUuid,
  joIsEdiNeeded,
  joIsLegal,
  joIsSalesRefund,
  joPostInitRounding,
  joPostState,
  joQrCodeSrc,
  joSentState,
  joShouldComputeXml,
  joShowResetToDraft,
  joXmlAttachmentName,
} from './lib/codes';

export {
  joBaseLinesEdiIds,
  joGrossSubtotalAndDiscount,
  type JoGrossSubtotalResult,
} from './lib/base-lines';

export {
  joAddressNode,
  joCustomerContactNode,
  joFormatFloat,
  joInvoiceConfigVals,
  joInvoiceHeaderValues,
  joPartyNode,
  joPaymentMeansNode,
  joSanitizePhone,
  joSellerSupplierPartyNode,
  joTaxCategoryCode,
  joTaxCategoryNode,
  type JoPartnerRef,
  type JoPartyRole,
  type JoReversedEntry,
} from './lib/ubl';

export {
  joClearItemDescription,
  joDocumentTaxSubtotalNode,
  joLineAllowanceChargeNode,
  joLineClassifiedTaxCategoryNode,
  joLineEdiId,
  joLineIdNode,
  joLinePriceNode,
  joLineQuantityUnitCode,
  joLineTaxSubtotalNode,
} from './lib/line-nodes';

export {
  joDocumentAllowanceCharge,
  joDocumentTaxTotal,
  joLineTaxTotal,
  joMonetaryTotalNode,
  joMonetaryTotals,
  type JoMonetaryTotals,
} from './lib/totals';

export {
  joConfigErrors,
  joFieldErrors,
  joInvoicePdfDeleteError,
  joIsExemptTax,
  joValidationErrors,
  type JoCompanyConfig,
  type JoFieldErrorInput,
  type JoInvoiceLineRef,
} from './lib/validation';

export {
  joEdiApplicable,
  joExtraEdiLabel,
  joJofotaraHeaders,
  joPlaceholderAttachment,
  joRejectionDecision,
  joSendDecision,
  joValidationAlerts,
  type JoAlert,
  type JoAlertMove,
  type JoPlaceholderAttachment,
  type JoRejectionDecision,
  type JoSendDecision,
} from './lib/send';
