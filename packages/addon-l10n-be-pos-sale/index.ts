/**
 * Public Belgium POS-sale localization entry point.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  BE_COUNTRY_CODE,
  BE_INTRACOM_FISCAL_POSITION_XMLID,
  isBelgianCountryCode,
} from './lib/intracom';
export { bePosDataReadRecords } from './lib/pos-config';
export type {
  BeIntracomFiscalPosition,
  BePosDataContext,
  PosDataRecord,
  PosDataRecordWithIntracom,
} from './lib/pos-config';
export {
  BE_INVOICE_REQUIRED_BODY,
  BE_INVOICE_REQUIRED_TITLE,
  checkIsToInvoice,
  paymentScreenMountedPlan,
  toggleIsToInvoicePlan,
} from './lib/payment-screen';
export type {
  BeInvoiceCheckInput,
  PaymentScreenMountedPlan,
  PosOrderLine,
  PosTaxRef,
  ToggleIsToInvoicePlan,
} from './lib/payment-screen';
