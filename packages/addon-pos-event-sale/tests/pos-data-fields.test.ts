import { describe, expect, test } from 'bun:test';

import { extendPosDataFields, POS_DATA_FIELDS } from '../index';

// Odoo 20 source: odoo-old/addons/pos_event_sale/models (pinned 67611077d3ee):
//   event_registration.py _load_pos_data_fields :10-12
//   sale_order_line.py    _load_pos_data_fields :8-10

describe('extendPosDataFields (_load_pos_data_fields)', () => {
  test('event.registration loads its sale order line link', () => {
    // event_registration.py:12 appends 'sale_order_line_id'.
    expect(extendPosDataFields('event.registration', ['id', 'event_id'])).toEqual([
      'id',
      'event_id',
      'sale_order_line_id',
    ]);
  });

  test('sale.order.line loads the event ticket and slot', () => {
    // sale_order_line.py:10 appends 'event_ticket_id', 'event_slot_id'.
    expect(extendPosDataFields('sale.order.line', ['id'])).toEqual([
      'id',
      'event_ticket_id',
      'event_slot_id',
    ]);
  });

  test('the super() fields come first and the input is not mutated', () => {
    const fields = ['id'];
    const extended = extendPosDataFields('event.registration', fields);
    expect(extended).toEqual(['id', 'sale_order_line_id']);
    expect(fields).toEqual(['id']);
    expect(POS_DATA_FIELDS['event.registration']).toEqual(['sale_order_line_id']);
  });
});
