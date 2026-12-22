/**
 * Public Spain eCommerce entry point.
 * Implementation is private under lib/ (packages/README.md).
 */
export { esIsBelowSimplifiedInvoiceLimit, esIsWithinSimplifiedInvoiceLimit } from './lib/limits';
export { esMandatoryBillingAddressFields, VAT_FIELD } from './lib/partner-address';
export type { MandatoryBillingAddressInput } from './lib/partner-address';
export { esJournalComputePlan } from './lib/sale-order';
export type { JournalComputeOrder, JournalComputePlan } from './lib/sale-order';
export {
  esSelectSimplifiedInvoiceJournal,
  esSimplifiedInvoiceJournalSearchDomain,
  SIMPLIFIED_INVOICE_JOURNAL_FIELD_DOMAIN,
  SIMPLIFIED_INVOICE_JOURNAL_HELP,
  SIMPLIFIED_INVOICE_JOURNAL_LABEL,
} from './lib/website';
export type { Domain, DomainLeaf } from './lib/website';
export { esSimplifiedJournalTemplateValues } from './lib/chart-template';
export type {
  SimplifiedJournalSource,
  SimplifiedJournalTemplateValues,
  SimplifiedJournalValues,
} from './lib/chart-template';
export {
  SIMPLIFIED_JOURNAL_CODE,
  SIMPLIFIED_JOURNAL_NAME,
  SIMPLIFIED_JOURNAL_TYPE,
  SIMPLIFIED_JOURNAL_XMLID,
} from './lib/simplified-journal';
export type { SimplifiedJournalReference } from './lib/simplified-journal';
