// Public entry point: pure ports of Odoo 20 l10n_fi_sale. Implementation
// lives in lib/ and is private (packages/README.md). docs/diff/l10n-fi-sale.md
// maps every Odoo method to ported, gap or out of scope.

export {
  FinnishReferenceError,
  REFERENCE_REQUIRES_DIGITS,
  finnishCheckDigit,
  number2numeric,
  paymentReferenceFinnish,
} from './lib/finnish-reference';
export { applyReferenceOnWrite } from './lib/sale-order';
export type { SaleOrderWriteValues } from './lib/sale-order';
