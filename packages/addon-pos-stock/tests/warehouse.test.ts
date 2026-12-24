import { describe, expect, test } from 'bun:test';

import {
  computePickingTypeCreateValues,
  countSchedulerTasks,
  computePickingTypeUpdateValues,
  computePosSequenceValues,
  planMissingPosPickingTypes,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_stock/models/stock_warehouse.py
// (pinned 67611077d3ee), lines cited per describe.

describe('_get_sequence_values (stock_warehouse.py:9-19)', () => {
  test('the PoS sequence is named after the warehouse with a /POS/ prefix', () => {
    expect(
      computePosSequenceValues({ warehouseName: 'Main', warehouseCode: 'WH', companyId: 3 }),
    ).toEqual({
      name: 'Main Picking POS',
      prefix: 'WH/POS/',
      padding: 5,
      company_id: 3,
    });
  });
});

describe('_get_picking_type_update_values (stock_warehouse.py:21-26)', () => {
  test('the PoS operation type delivers from the stock location', () => {
    expect(computePickingTypeUpdateValues(12)).toEqual({
      pos_type_id: { default_location_src_id: 12 },
    });
  });
});

describe('_get_picking_type_create_values (stock_warehouse.py:28-40)', () => {
  test('the PoS outgoing type takes the next sequence and reserves two', () => {
    expect(
      computePickingTypeCreateValues({
        maxSequence: 5,
        lotStockId: 12,
        customerLocationId: 13,
        companyId: 3,
      }),
    ).toEqual({
      pos_type_id: {
        name: 'PoS Orders',
        code: 'outgoing',
        default_location_src_id: 12,
        default_location_dest_id: 13,
        sequence: 6,
        company_id: 3,
      },
      maxSequence: 7,
    });
  });
});

describe('_get_scheduler_tasks_to_do (stock_rule.py:14-16)', () => {
  test('pos_stock adds one scheduler task', () => {
    expect(countSchedulerTasks(2)).toBe(3);
    expect(countSchedulerTasks(0)).toBe(1);
  });
});

describe('_create_missing_pos_picking_types (stock_warehouse.py:42-47)', () => {
  test('only warehouses without a PoS operation type are planned', () => {
    expect(
      planMissingPosPickingTypes([
        { id: 1, posTypeId: null },
        { id: 2, posTypeId: 9 },
        { id: 3, posTypeId: null },
      ]),
    ).toEqual([1, 3]);
  });
});
