import { describe, expect, test } from 'bun:test';

import { ANALYTIC_COSTS_DEFAULT, computeAnalyticCosts } from '../index';

// Odoo 20 source: odoo-old/addons/project_stock_account/models/
// stock_picking_type.py:9-20.

describe('computeAnalyticCosts (_compute_analytic_costs, :17-20)', () => {
  test('the analytic costs flag is always false', () => {
    // :19-20: for picking_type in self: picking_type.analytic_costs = False
    expect(computeAnalyticCosts()).toBe(false);
  });

  test('the field default is false', () => {
    expect(ANALYTIC_COSTS_DEFAULT).toBe(false);
  });
});
