// Public entry point: pure ports of Odoo 20 account_payment_custom (the wire
// transfer bank statement matching, the wire transfer payment method, the
// payment provider code/cron/availability decisions, the payment creation
// decision and the portal invoice flag). Implementation lives in lib/ and is
// private (packages/README.md). docs/diff/account_payment_custom.md maps every
// method to ported, gap or out of scope.

export { REPORT_REASONS_MAPPING } from './lib/const';

export {
  matchWireTransferTransactions,
  partnerMatches,
  statementLineMatchesTransaction,
} from './lib/bank-statement-matching';
export type {
  BankStatementLine,
  WireTransferMatch,
  WireTransferTransaction,
} from './lib/bank-statement-matching';

export { getPaymentMethodInformation, WIRE_TRANSFER_PAYMENT_METHOD } from './lib/payment-method';
export type { PaymentMethodInformation } from './lib/payment-method';

export {
  computeWireTransferCronActive,
  filterAvailableProviders,
  getProviderCode,
  hasWireTransferProvider,
  shouldToggleWireTransferCron,
} from './lib/payment-provider';
export type {
  AvailableProvidersResult,
  PaymentProviderRef,
  ProviderAvailabilityEntry,
} from './lib/payment-provider';

export { shouldCreatePayment } from './lib/payment-transaction';

export { withInvoiceFlag } from './lib/portal';
