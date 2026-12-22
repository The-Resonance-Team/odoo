// TicketBAI refund reasons and the POS config payload that carries them.
// Sources: odoo-old/addons/l10n_es/models/account_move.py:167-174 (the shared
// selection), odoo-old/addons/l10n_es_edi_tbai_pos/models/pos_order.py:40-50
// and odoo-old/addons/l10n_es_edi_tbai_pos/models/pos_config.py:7-19.

/** One `selection` entry: the stored value and its label. */
export interface RefundReason {
  readonly value: string;
  readonly name: string;
}

/**
 * `account.move._l10n_es_refund_reason_selection`
 * (l10n_es/models/account_move.py:167-174): the five refund reasons of Law
 * 37/1992 article 80, in source order.
 */
export const L10N_ES_REFUND_REASONS: readonly RefundReason[] = [
  { value: 'R1', name: 'R1: Art. 80.1, 80.2, 80.6 and rights founded error' },
  { value: 'R2', name: 'R2: Art. 80.3' },
  { value: 'R3', name: 'R3: Art. 80.4' },
  { value: 'R4', name: 'R4: Art. 80 - other' },
  { value: 'R5', name: 'R5: Corrective invoice for simplified invoices' },
];

/**
 * `pos.order._l10n_es_refund_reason_selection` (pos_order.py:48-50): the POS
 * model delegates to `account.move`, so the shared catalog above is the
 * whole behavior.
 */
export function refundReasonSelection(): readonly RefundReason[] {
  return L10N_ES_REFUND_REASONS;
}

/**
 * The `_tbai_refund_reasons` entries of `pos.config._load_pos_data_read`
 * (pos_config.py:12-17): the whole selection except `R5`, which is reserved
 * for simplified invoices (a POS order is always one). Odoo builds new dicts
 * from `selection_ids`; this returns copies as well.
 */
export function tbaiPosRefundReasons(
  selection: readonly RefundReason[] = L10N_ES_REFUND_REASONS,
): RefundReason[] {
  return selection
    .filter((reason) => reason.value !== 'R5')
    .map((reason) => ({ value: reason.value, name: reason.name }));
}

/**
 * `pos.config._load_pos_data_read` (pos_config.py:7-19): only when the
 * loaded data is non-empty and the company's country is Spain does the first
 * record get `_tbai_refund_reasons`. The `ir.model.fields` lookup that
 * produces the selection in Odoo is replaced by the catalog itself. Odoo
 * mutates `data` in place; this returns a copy and leaves the input intact.
 */
export function posConfigLoadDataWithRefundReasons(input: {
  readonly data: readonly Readonly<Record<string, unknown>>[];
  readonly countryCode: string | null;
  readonly selection?: readonly RefundReason[];
}): Record<string, unknown>[] {
  const data = input.data.map((record) => ({ ...record }));
  if (data.length > 0 && input.countryCode === 'ES') {
    data[0]!['_tbai_refund_reasons'] = tbaiPosRefundReasons(input.selection);
  }
  return data;
}
