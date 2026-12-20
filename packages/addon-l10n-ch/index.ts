/**
 * Public Switzerland localization entry point: Swiss QR-bill payload and
 * checks, QRR/SCOR references, invoice and wizard decisions, chart-template
 * defaults and the VAT report structure.
 * Implementation is private under lib/ (packages/README.md).
 */

export { mod10r } from './lib/mod10r';

export {
  checkQrIbanRange,
  formatAccountNumber,
  getIbanPart,
  normalizeAccountNumber,
  prepareQrIban,
  qrIbanFromAccountNumber,
  sanitizeAccountNumber,
  validateIban,
  validateQrIban,
} from './lib/iban';
export type { IbanCheck, QrIbanPreparation } from './lib/iban';

export {
  filterSwissQrText,
  isIso11649Reference,
  isQrReference,
  partnerAddressLines,
  UNICODE_ALLOWED,
} from './lib/qr-bill';
export type { SwissQrAddress } from './lib/qr-bill';
export { buildSwissQrValues, swissQrGenerationParams } from './lib/qr-bill-payload';
export type {
  SwissQrBillInput,
  SwissQrCreditor,
  SwissQrDebtor,
  SwissQrGenerationParams,
} from './lib/qr-bill-payload';

export {
  appendSwissQrMethod,
  checkSwissQrCode,
  displayQrBankOptions,
  isSwissCountry,
  qrDebtorCheck,
  SWISS_COUNTRY_CODES,
  SWISS_QR_METHOD,
  swissQrErrorMessages,
} from './lib/qr-checks';
export type {
  QrMethod,
  SwissQrCheckPartner,
  SwissQrCodeCheckInput,
  SwissQrDisplayInput,
  SwissQrErrorInput,
} from './lib/qr-checks';

export {
  computeQrrNumber,
  getQrrNumber,
  isSwissPaymentReferenceValid,
  paymentReferenceWarning,
  processSaleOrderReference,
  QRR_NUMBER_LENGTH,
  spaceQrrReference,
  spaceScorReference,
  SWISS_INVOICE_REFERENCE_MODEL,
  SWISS_PAYMENT_REFERENCE_WARNING,
} from './lib/qrr';

export {
  determineInvoicesText,
  dispatchInvoicesToPrint,
  faultyInvoicesAction,
  isSwissInvoiceQrValid,
  planSwissQrInvoiceWizard,
  planSwissQrPrint,
} from './lib/qr-invoice';
export type {
  SwissInvoiceBank,
  SwissInvoiceQrInput,
  SwissQrDispatch,
  SwissQrFaultyInvoicesAction,
  SwissQrPrintAction,
  SwissQrWizardPlan,
  SwissQrWizardValues,
} from './lib/qr-invoice';

export { CH_CHART_TEMPLATE_DEFAULTS } from './lib/template-defaults';
export type {
  ChChartTemplateDefaults,
  ChTemplateDefaultValue,
  ChTemplateFieldValues,
  ChTemplateRefModel,
} from './lib/template-defaults';

export { CH_TAX_REPORT, swissTaxReportLine } from './lib/tax-report';
export type {
  ChReportColumn,
  ChReportExpression,
  ChTaxReport,
  ChTaxReportLine,
} from './lib/tax-report';
