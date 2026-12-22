// Public GCC Point of Sale entry point: receipt conditions, settlement
// detection and the dual-language layout decisions. Implementation lives in
// lib/ and is private (packages/README.md). docs/diff/l10n-gcc-pos.md maps
// every Odoo method to ported, gap or out of scope.

export { GCC_COUNTRY_CODES, isGccCountry } from './lib/countries';
export type { GccCountryCode } from './lib/countries';

export { isSettlement, receiptConditions } from './lib/receipt';
export type {
  GccReceiptConditions,
  GccReceiptConditionsInput,
  PosPaymentLine,
  SettlementInput,
} from './lib/receipt';

export {
  GCC_RECEIPT_LABELS,
  receiptHeaderTitle,
  receiptLabel,
  taxInvoiceTitle,
} from './lib/receipt-layout';
export type {
  GccReceiptLabel,
  GccReceiptLabelName,
  GccReceiptTitleInput,
  ReceiptLabelInput,
  TaxInvoiceTitleInput,
} from './lib/receipt-layout';
