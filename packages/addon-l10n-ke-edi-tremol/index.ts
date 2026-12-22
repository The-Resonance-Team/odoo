/**
 * Public Kenya Tremol fiscal-device localization entry point: the pure
 * decisions and serialisers of Odoo 20's `l10n_ke_edi_tremol`.
 * Implementation is private under lib/ (packages/README.md). ORM models,
 * views, reports, assets and the device proxy are out of scope; see
 * docs/diff/l10n-ke-edi-tremol.md.
 */

export { KE_DEFAULT_CU_PROXY_ADDRESS, KE_NEUTRALIZED_CU_PROXY_ADDRESS } from './lib/constants';

export { KE_EXEMPTION_NUMBER_FIELD, keCommercialFields } from './lib/partner';

export { decodeCp1251 } from './lib/cp1251';

export { l10nKeFmt, stripKeChars } from './lib/format';
export type { KeFmtValue } from './lib/format';

export { L10N_KE_WIRE_TAX_RATE, wireTaxRate } from './lib/wire-tax-rate';

export {
  formatPythonFixed,
  pythonFloatStr,
  pythonRound,
  trimFixedZeros,
} from './lib/python-compat';

export {
  isKeFiscalDeviceDetailsFilled,
  isKeSendWarningMove,
  showKeSendButton,
} from './lib/fiscal-device';
export type { KeFiscalDeviceMove } from './lib/fiscal-device';

export { KE_VALIDATION_MESSAGES, validateKeMove } from './lib/validate-move';
export type {
  KeLineForValidation,
  KeMoveForValidation,
  KeMoveValidationError,
  KeTaxForValidation,
} from './lib/validate-move';

export { keCurrencyRate } from './lib/currency-rate';
export type { KeAmounts, KeCurrencyRateInput } from './lib/currency-rate';

export { KE_OPEN_FISCAL_RECORD, serializeOpenInvoice } from './lib/open-invoice-message';
export type { KeOpenInvoiceInput, KePartnerAddress } from './lib/open-invoice-message';

export {
  distributeDiscounts,
  KE_SALE_OF_ARTICLE,
  serializeLineMessages,
} from './lib/line-messages';
export type {
  KeInvoiceLine,
  KeItemCode,
  KeLineTaxDetail,
  KeLinesMessagesInput,
} from './lib/line-messages';

export { KE_CLOSE_RECEIPT, KE_READ_DATETIME, serializeCuMessages } from './lib/cu-messages';
export type { KeCuMessagesInput } from './lib/cu-messages';

export {
  KE_OSCU_ACTIVE_MESSAGE,
  KeCuPostError,
  keCuPostAction,
  pythonJsonDumpsStrings,
} from './lib/cu-action';
export type {
  KeCuAction,
  KeCuActionParam,
  KeCuPostErrorKind,
  KeCuPostMove,
  KeCuPostRequest,
} from './lib/cu-action';

export { KeCuResponseError, parseKeCuResponses } from './lib/cu-responses';
export type { KeCuDeviceResponse, KeCuResponseFields } from './lib/cu-responses';

export {
  KE_SEND_WARNING_ALERT_KEY,
  keInvoiceRenderError,
  keSendAlert,
  keSendAndPrintBlockMessage,
  keSendWarningMessage,
  keSendWarningMoves,
} from './lib/send-alerts';
export type { KeInvoiceRenderError, KeSendAlert } from './lib/send-alerts';
