import { describe, expect, test } from 'bun:test';

import { computeAnalyticCosts } from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp_account/models/stock_picking_type.py
// (pinned 67611077d3ee). Pure decision extracted from the source.

describe('computeAnalyticCosts (stock_picking_type.py:12-17)', () => {
  test('manufacturing operations force analytic costs on', () => {
    expect(computeAnalyticCosts('mrp_operation', false)).toBe(true);
    expect(computeAnalyticCosts('mrp_operation', true)).toBe(true);
  });

  test('other picking types keep the super value', () => {
    expect(computeAnalyticCosts('incoming', false)).toBe(false);
    expect(computeAnalyticCosts('outgoing', true)).toBe(true);
    expect(computeAnalyticCosts('internal', false)).toBe(false);
  });
});
