import { describe, expect, test } from 'bun:test';

import { checkLineAutoMergeableWeight, checkPickingAutoMergeableWeight } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/stock_picking_batch.py
// (pinned 67611077d3ee), lines cited per describe.

describe('checkPickingAutoMergeableWeight (_is_picking_auto_mergeable, :9-16)', () => {
  test('without a maximum weight the super result holds', () => {
    expect(
      checkPickingAutoMergeableWeight({
        superResult: true,
        batchWeight: 100,
        pickingWeight: 100,
        batchMaxWeight: 0,
      }),
    ).toBe(true);
    expect(
      checkPickingAutoMergeableWeight({
        superResult: false,
        batchWeight: 0,
        pickingWeight: 0,
        batchMaxWeight: 0,
      }),
    ).toBe(false);
  });

  test('the batch plus the picking must stay under the maximum', () => {
    // :15-16 batch_weight + picking.weight <= batch_max_weight
    expect(
      checkPickingAutoMergeableWeight({
        superResult: true,
        batchWeight: 4,
        pickingWeight: 6,
        batchMaxWeight: 10,
      }),
    ).toBe(true);
    expect(
      checkPickingAutoMergeableWeight({
        superResult: true,
        batchWeight: 4,
        pickingWeight: 7,
        batchMaxWeight: 10,
      }),
    ).toBe(false);
  });
});

describe('checkLineAutoMergeableWeight (_is_line_auto_mergeable, :18-24)', () => {
  test('the wave plus the line must stay under the maximum', () => {
    expect(
      checkLineAutoMergeableWeight({
        superResult: true,
        waveWeight: 2,
        weight: 3,
        batchMaxWeight: 5,
      }),
    ).toBe(true);
    expect(
      checkLineAutoMergeableWeight({
        superResult: true,
        waveWeight: 2,
        weight: 4,
        batchMaxWeight: 5,
      }),
    ).toBe(false);
    expect(
      checkLineAutoMergeableWeight({
        superResult: true,
        waveWeight: 2,
        weight: 4,
        batchMaxWeight: 0,
      }),
    ).toBe(true);
  });
});
