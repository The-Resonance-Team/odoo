/**
 * Public GCC invoice stock account entry point: the bilingual SN/LN table
 * header payloads of `l10n_gcc_invoice_stock_account` and the template
 * identity. Implementation is private under lib/ (packages/README.md).
 */
export {
  GCC_INVOICE_DOCUMENT_TEMPLATE,
  SNLN_COLUMNS,
  SNLN_HEADER_LABELS,
  SNLN_INVOICE_TEMPLATE,
  snlnHeader,
  snlnHeaderExtras,
} from './lib/snln-headers';
export type {
  SnlnColumn,
  SnlnDisplay,
  SnlnHeaderCell,
  SnlnHeaderExtra,
  SnlnLang,
} from './lib/snln-headers';
