// Pure port of the Indonesia POS QRIS transaction extensions.
//
// Source: odoo-old/addons/l10n_id_pos/models/qris_transaction.py and
// models/pos_order.py (Odoo 20 @ 67611077d3ee). The ORM search, the field
// definition and the ValidationError raise stay in the caller.

/** The PoS order model added to the QRIS supported models. */
export const POS_ORDER_MODEL = 'pos.order';

/**
 * `_get_supported_models` (qris_transaction.py:7-8): the base list with
 * 'pos.order' appended, in Odoo order. The base list belongs to l10n_id
 * (`['account.move']` in Odoo 20) and is passed in rather than duplicated.
 */
export function idPosQrisSupportedModels(base: readonly string[]): readonly string[] {
  return [...base, POS_ORDER_MODEL];
}

/** One Odoo search domain leaf, in the rewrite's plain-object form. */
export interface IdPosDomainLeaf {
  readonly field: string;
  readonly operator: '=';
  readonly value: string;
}

/**
 * `_get_record` (qris_transaction.py:10-15): a pos.order record is searched by
 * `uuid` = model_id (the PoS order uuid), not by id. Every other model
 * delegates to the base implementation, which l10n_id defines for
 * account.move; null represents that delegation, so the caller keeps the base
 * lookup. The search itself and its recordset are not ported.
 */
export function idPosQrisRecordDomain(
  model: string,
  modelId: string,
): readonly IdPosDomainLeaf[] | null {
  if (model !== POS_ORDER_MODEL) {
    return null;
  }
  return [{ field: 'uuid', operator: '=', value: modelId }];
}

/**
 * `pos.order.l10n_id_qris_transaction_ids` (pos_order.py:8-10): the many2many
 * link l10n_id's QR flow writes into once a transaction exists. The ORM field,
 * its relation table and the account.group_account_invoice ACL stay in the
 * ledger.
 */
export const POS_ORDER_QRIS_LINK_FIELD = {
  name: 'l10n_id_qris_transaction_ids',
  type: 'many2many',
  comodel: 'l10n_id.qris.transaction',
  groups: 'account.group_account_invoice',
} as const;

export type PosOrderQrisLinkField = typeof POS_ORDER_QRIS_LINK_FIELD;
