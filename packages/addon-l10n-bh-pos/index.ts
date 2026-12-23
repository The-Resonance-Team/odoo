/**
 * Public Bahrain POS localization entry point.
 * Implementation is private under lib/ (packages/README.md).
 */
export { isBhCompany, posDataFields } from './lib/pos-data';
export { bhReceiptConditions, bhReceiptTitleFlags } from './lib/receipt';
export type {
  BhReceiptConditions,
  BhReceiptInput,
  BhReceiptTitleFlags,
  BhReceiptTitleInput,
} from './lib/receipt';
