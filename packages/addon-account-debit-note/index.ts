// Public entry point: pure ports of Odoo 20 account_debit_note (the debit
// note wizard validation, computed values, copy defaults and action shape,
// plus the journal and account.move sequence decisions). Implementation lives
// in lib/ and is private (packages/README.md). docs/diff/account-debit-note.md
// maps every method to ported, gap or out of scope.

export {
  buildDebitAction,
  checkDebitMoves,
  computeDebitJournalType,
  computeDebitMoveType,
  isInvoiceMoveType,
  isRefundMoveType,
  prepareDebitDefaultValues,
} from './lib/debit-note';
export type {
  DebitAction,
  DebitActionDomain,
  DebitDefaultValues,
  DebitMoveFacts,
  DebitOriginMove,
  PrepareDebitOptions,
} from './lib/debit-note';

export {
  computeDebitSequence,
  computeStartingSequence,
  countDebitNotes,
  debitOriginFilter,
} from './lib/debit-sequence';
