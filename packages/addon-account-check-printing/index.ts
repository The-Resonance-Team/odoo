// Public entry point: pure ports of Odoo 20 account_check_printing
// (account.payment check number, label and stub page values, account.journal
// check sequencing and layouts, the print plan and the check payment method).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/account-check-printing.md maps every method to ported, gap or out
// of scope.

export {
  buildAmlDefaultDisplayNameList,
  computeCheckNumber,
  computeCheckNumberPadding,
  computeShowCheckNumber,
  fillCheckLine,
  INV_LINES_PER_STUB,
  isDecimal,
  validateCheckNumber,
} from './lib/check-values';
export type { DisplayNamePart } from './lib/check-values';

export {
  computeCheckNextNumber,
  getCheckPrintingLayouts,
  MAX_INT32,
  validateCheckNextNumber,
} from './lib/check-sequence';
export type { CheckLayoutOption, CheckNextNumberResult } from './lib/check-sequence';

export {
  computeNextPreNumberedCheckNumber,
  planPrintChecks,
  resolveCheckLayout,
  selectPaymentsToPrint,
} from './lib/print-checks';
export type { PaymentSelection, PrintablePayment, PrintChecksPlan } from './lib/print-checks';

export {
  buildCheckPageInfo,
  buildCheckPages,
  computeWriteoffRatio,
  isOutboundMoveType,
  isStubHeader,
  paginateStubLines,
  prepareStubLine,
  stubTypeGroup,
} from './lib/stub-pages';
export type {
  CheckPageContext,
  CheckPageInfo,
  PrepareStubLineInput,
  PrepareStubLineResult,
  StubHeaderLine,
  StubInvoice,
  StubLine,
  StubLineValues,
  StubPartial,
} from './lib/stub-pages';

export { getPaymentMethodInformation } from './lib/payment-method';
export type { PaymentMethodInformation } from './lib/payment-method';

export { CHECK_PRINTING_DEFAULTS } from './lib/settings';
