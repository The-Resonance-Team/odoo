// Public entry point: pure ports of the Odoo 20 l10n_bg_ledger addon (the
// Bulgarian VAT document selections, journal defaults and the account.move
// document type/number computes). Implementation lives in lib/ and is private
// (packages/README.md). ORM fields, views and translations are not ported;
// docs/diff/l10n-bg-ledger.md maps every method to ported, gap or out of scope.

export { BG_DOCUMENT_TYPES, BG_EXEMPTION_REASONS } from './lib/document-types';
export type { BgSelectionRow } from './lib/document-types';

export { BG_JOURNAL_DOCUMENT_DEFAULTS } from './lib/journal-defaults';
export type { BgJournalDocumentSelections } from './lib/journal-defaults';

export {
  computeBgDocumentNumber,
  computeBgDocumentType,
  isSaleDocument,
} from './lib/move-document';
export type {
  BgDocumentNumberInput,
  BgDocumentTypeInput,
  BgDocumentTypeResult,
} from './lib/move-document';
