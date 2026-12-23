/**
 * Public Taiwan ECPay e-invoicing POS entry point: the pure, DB-free
 * behavior of Odoo 20's l10n_tw_edi_ecpay_pos (POS data loading, carrier
 * choices and validation, invoice-month and uniform-invoice mappings, the
 * order/invoice values, the receipt data and the POS frontend decisions).
 * Implementation is private under lib/ (packages/README.md).
 *
 * The ORM models and fields, views, QWeb receipts, asset bundles, HTTP
 * client, QR PNG encoding, dialogs and translations are out of scope;
 * docs/diff/l10n-tw-edi-ecpay-pos.md maps every Odoo item to ported, gap or
 * out of scope.
 */

export {
  isEcpayEnabled,
  limitedPartnerRows,
  posConfigReadValues,
  posDataFields,
  xmlIdsToLoad,
} from './lib/pos-config';
export type {
  EcpayCompanyCredentials,
  LimitedPartnerInput,
  PartnerRow,
  PosConfigReadInput,
} from './lib/pos-config';

export { invoiceMonth } from './lib/invoice-month';

export { formatTaipeiDateTime, parseOdooDateTime, transferTime } from './lib/time';
export type { OdooDateTimeParts } from './lib/time';

export {
  CARRIER_TYPES,
  CARRIER_TYPE_POPUP_LABELS,
  CARRIER_TYPE_REGEX,
  CARRIER_TYPE_SELECTION,
  CARRIERS_REQUIRE_NUMBER,
  LOVE_CODE_REGEX,
  MOBILE_BARCODE_REGEX,
  SMART_CARD_CARRIERS,
  carrierNumberPlaceholder,
  carrierStateFromOrder,
  showCarrierNumber,
  showCarrierNumber2,
  showCarrierType,
  showReEnterCarrierNumber,
  showReEnterLoveCode,
  showValidateCarrierNumber,
  showValidateLoveCode,
  validateCarrierInfo,
} from './lib/carrier';
export type {
  CarrierType,
  EcpayInfoPayload,
  EcpayInfoState,
  EcpayInfoValidation,
  EcpayOrderCarrierFields,
} from './lib/carrier';

export {
  loveCodeError,
  loveCodeRequest,
  mobileBarcodeError,
  mobileBarcodeRequest,
} from './lib/pos-session';
export type { EcpayCarrierCheckRequest, EcpayCarrierCheckResponse } from './lib/pos-session';

export { computeIsB2b, posOrderInvoiceSendPlan, prepareInvoiceVals } from './lib/pos-order';
export type {
  PosOrderEcpaySource,
  PosOrderInvoiceFields,
  PosOrderInvoiceSendPlan,
  PrepareInvoiceValsInput,
  PrepareInvoiceValsResult,
} from './lib/pos-order';

export { uniformInvoiceCall, uniformInvoicePlan } from './lib/uniform-invoice';
export type {
  EcpayUniformInvoiceResponse,
  UniformInvoiceCall,
  UniformInvoiceCallInput,
  UniformInvoiceJsonResponse,
  UniformInvoicePlan,
  UniformInvoicePlanInput,
  UniformInvoiceValues,
} from './lib/uniform-invoice';

export {
  askEcpayInfoPlan,
  ecpayInfoFromPopup,
  ecpayInvoiceInfo,
  invoiceButtonWriteValues,
  isPrintEcpayInvoice,
  orderSetupPlan,
  partnerEcpayPlan,
  paymentScreenSetupPlan,
  paymentTogglePlan,
  refundPartnerPlan,
} from './lib/pos-frontend';
export type {
  AskEcpayInfoInput,
  AskEcpayInfoPlan,
  EcpayInvoiceInfo,
  EcpayInvoiceInfoInput,
  InvoiceButtonOrder,
  InvoiceButtonWrite,
  IsPrintEcpayInvoiceInput,
  OrderSetupInput,
  OrderSetupPlan,
  PartnerEcpayInput,
  PartnerEcpayPlan,
  PaymentScreenSetupInput,
  PaymentScreenSetupPlan,
  PaymentTogglePlan,
  RefundPartnerInput,
  RefundPartnerPlan,
} from './lib/pos-frontend';

export {
  ECPAY_UPLOAD_ERROR_MESSAGE,
  ordersNeedingUniformInvoice,
  posStoreInvoicePlan,
} from './lib/pos-store';
export type {
  PosStoreInvoiceInput,
  PosStoreInvoicePlan,
  PosStoreInvoiceValues,
  UniformInvoiceStoreResponse,
} from './lib/pos-store';

export {
  ECPAY_RECEIPT_SEPARATOR,
  ECPAY_RECEIPT_TEMPLATE_IDS,
  ecpayPrintPlan,
  printerLineAmounts,
  receiptExtraData,
  receiptLineAmounts,
  receiptTemplatesToRender,
  shouldPrintEcpayInvoice,
} from './lib/receipt';
export type {
  EcpayPrintPlan,
  EcpayPrintPlanInput,
  EcpayReceiptState,
  PosReceiptData,
  PrinterLineLike,
  ReceiptExtraInput,
  ReceiptLineAmounts,
  ReceiptLineLike,
} from './lib/receipt';
