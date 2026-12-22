/**
 * Public Gulf Cooperation Council invoice localization entry point.
 * Implementation is private under lib/ (packages/README.md).
 */
export { GCC_COUNTRY_GROUP_CODE, isGccCountry } from './lib/country';
export type { GccCountry } from './lib/country';

export {
  DEFAULT_INVOICE_REPORT,
  GCC_INVOICE_REPORT,
  gccInvoiceReportName,
  gccInvoiceTitle,
} from './lib/invoice';

export {
  gccLineName,
  gccSectionTaxAmount,
  gccSectionTotal,
  gccTaxAmount,
  withGccTaxAmount,
  withGccTaxAmounts,
} from './lib/line';
export type { GccAmountLine, GccLineNameInput, GccProductNames, GccTaxAmount } from './lib/line';

export { arabicNumeralSpacing } from './lib/product';
