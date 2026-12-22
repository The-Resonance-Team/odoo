/**
 * Public Switzerland Point of Sale localization entry point: the pure POS
 * order decisions of Odoo 20's `l10n_ch_pos`. Implementation is private under
 * lib/ (packages/README.md).
 */
export { hasPaymentMethodWithoutJournal, isSwissPosOrder, partnerBankId } from './lib/pos-order';
export type { Id, PosOrderBankValues } from './lib/pos-order';
