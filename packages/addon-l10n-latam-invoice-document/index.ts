/**
 * Public entry point: pure ports of Odoo 20 l10n_latam_invoice_document (the
 * LATAM document type model, journal and move document decisions, the chart
 * template fragment, the reversal and debit-note wizards and the invoice
 * report columns). Implementation lives in lib/ and is private
 * (packages/README.md); docs/diff/l10n-latam-invoice-document.md maps every
 * Odoo method to ported, gap or out of scope.
 */

export type {
  Domain,
  JournalType,
  LatamDocumentType,
  LatamInternalType,
  MoveState,
  MoveType,
  SequenceNumberReset,
} from './lib/types';

export { documentTypeDisplayName, formatDocumentNumber } from './lib/document-type';

export { localizationUseDocuments } from './lib/company';

export {
  checkUseDocumentChange,
  computeDebitSequence,
  computeHasSequenceHoles,
  computeRefundSequence,
  journalCompanyUseDocuments,
  onchangeCompanyUseDocuments,
} from './lib/journal';
export type { OnchangeCompanyInput } from './lib/journal';

export { latamJournalTemplateValues } from './lib/chart-template';
export type { LatamJournalTemplateValues } from './lib/chart-template';

export {
  computeHighestName,
  computeManualDocumentNumber,
  computeMoveDocumentNumber,
  computeMoveUseDocuments,
  computeNamePlaceholderPlan,
  inverseMoveDocumentNumber,
  isManualDocumentNumber,
  shouldResetMoveName,
} from './lib/move-documents';
export type {
  InverseMoveDocumentNumberInput,
  InverseMoveDocumentNumberResult,
  ManualDocumentNumberInput,
  MoveDocumentNumberInput,
  ResetMoveNameInput,
} from './lib/move-documents';

export { computeMoveNamePlan } from './lib/move-name-plan';
export type { MoveNameFacts, MoveNamePlan } from './lib/move-name-plan';

export {
  computeMadeSequenceGap,
  computeStartingSequence,
  deduceSequenceNumberReset,
  noAntiRegexContext,
  searchUseDocuments,
  shouldSetNextMadeSequenceGap,
  skipFormatDocumentNumber,
} from './lib/move-sequence';
export type { StartingSequenceInput } from './lib/move-sequence';

export {
  documentsDomain,
  latamInternalTypes,
  selectMoveDocumentType,
  shouldComputeMoveDocumentType,
  shouldSearchAvailableDocumentTypes,
} from './lib/document-domain';
export type {
  AvailableDocumentTypesInput,
  DocumentsDomainInput,
  MoveDocumentTypeFilterInput,
  SelectDocumentTypeInput,
} from './lib/document-domain';

export {
  checkInvoiceTypeDocumentType,
  checkPostedLatamDocuments,
  receiptPostError,
} from './lib/checks';
export type {
  InvoiceTypeDocumentTypeInput,
  LatamMoveCheckCode,
  LatamMoveCheckError,
  LatamMoveCheckFacts,
  ReceiptPostInput,
} from './lib/checks';

export {
  onchangeReversalDocumentNumber,
  reversalDefaultValues,
  reversalDocumentsInfo,
  reversalManualDocumentNumber,
  reverseTypeMap,
  selectReversalDocumentType,
} from './lib/reversal';
export type { ReversalDocumentsInfo, ReversalDocumentsInfoInput } from './lib/reversal';

export { debitNoteDefaultValues, shouldRecomputeDebitDocumentType } from './lib/debit-note';

export { invoiceReportSelectList } from './lib/report';
