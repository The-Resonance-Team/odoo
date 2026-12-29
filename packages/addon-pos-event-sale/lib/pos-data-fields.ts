// Pure port of the POS-loaded field lists this bridge adds.
// Source: odoo-old/addons/pos_event_sale/models (pinned 67611077d3ee):
//   event_registration.py _load_pos_data_fields :10-12
//   sale_order_line.py    _load_pos_data_fields :8-10
// config and the super() list stay with the caller.

/** The models whose POS-loaded fields the bridge extends. */
export type PosDataModel = 'event.registration' | 'sale.order.line';

/** The extra fields, appended after the super() list. */
export const POS_DATA_FIELDS: Readonly<Record<PosDataModel, readonly string[]>> = {
  'event.registration': ['sale_order_line_id'],
  'sale.order.line': ['event_ticket_id', 'event_slot_id'],
};

/**
 * `_load_pos_data_fields(config)`: the super() fields followed by the
 * bridge's own, preserving the super() order.
 */
export function extendPosDataFields(model: PosDataModel, fields: readonly string[]): string[] {
  return [...fields, ...POS_DATA_FIELDS[model]];
}
