// Public entry point: pure ports of Odoo 20 l10n_fr_pdp_pos (the POS
// e-reporting decisions on account.move and the POS entry branch of the
// Flow 10 move query). Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/l10n-fr-pdp-pos.md maps every method to
// ported, gap or out of scope.

export {
  isSaleForPos,
  reportsPosIsTransactionEntry,
  suppressesMatchedTransactions,
} from './lib/pos-transaction';
export type { PosMoveFacts } from './lib/pos-transaction';

export { needUblCiiXml } from './lib/ubl-cii';
export type { UblCiiPosFacts } from './lib/ubl-cii';

export { isPosEntryTransactionMove } from './lib/f10-moves-query';
export type { F10MoveFacts } from './lib/f10-moves-query';
