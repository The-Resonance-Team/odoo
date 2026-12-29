import { describe, expect, test } from 'bun:test';

import { appendBatchGroupByCarrierKey } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/stock_picking_type.py
// (pinned 67611077d3ee), _get_batch_group_by_keys :33-35.

describe('appendBatchGroupByCarrierKey (_get_batch_group_by_keys, :33-35)', () => {
  test('the carrier flag is the last group-by key', () => {
    // :35 super()._get_batch_group_by_keys() + ['batch_group_by_carrier']
    expect(appendBatchGroupByCarrierKey(['picking_type_id', 'partner_id'])).toEqual([
      'picking_type_id',
      'partner_id',
      'batch_group_by_carrier',
    ]);
  });

  test('the input keys are not mutated', () => {
    const keys = ['picking_type_id'];
    appendBatchGroupByCarrierKey(keys);
    expect(keys).toEqual(['picking_type_id']);
  });
});
