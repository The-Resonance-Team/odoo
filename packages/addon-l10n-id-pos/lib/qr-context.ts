// Pure port of the Indonesia POS QR code context.
//
// Source: odoo-old/addons/l10n_id_pos/static/src/app/services/pos_store.js
// (Odoo 20 @ 67611077d3ee). The service patch and the RPC that carries the
// context stay in the caller.

/** The two context keys l10n_id's QR generation reads (res_bank.py:63-66). */
export interface PosQrisContext {
  readonly qris_model: 'pos.order';
  readonly qris_model_id: string;
}

/**
 * `PosStore.getQRCodeValueContext` (pos_store.js:5-11): the base context (empty
 * in point_of_sale) plus the model and the order uuid, so a QRIS transaction is
 * stored against the pos.order and later found by uuid. The QRIS keys are
 * added last and win over any base key.
 */
export function posQrisContext(
  base: Readonly<Record<string, unknown>>,
  orderUuid: string,
): Readonly<Record<string, unknown>> & PosQrisContext {
  return { ...base, qris_model: 'pos.order', qris_model_id: orderUuid };
}
