import { describe, expect, test } from 'bun:test';

import {
  ANALYTIC_LINE_CATEGORY_ADDITIONS,
  extendAnalyticLineCategorySelection,
  PICKING_ENTRY_CATEGORY,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_stock_account/models/
// account_analytic_line.py:6-8 (category selection_add).

const baseSelection = [{ value: 'other', label: 'Other' }] as const;

describe('extendAnalyticLineCategorySelection (category selection_add, :6-8)', () => {
  test('picking_entry is appended to the base selection', () => {
    // :7: selection_add=[('picking_entry', 'Inventory Transfer')]
    expect(extendAnalyticLineCategorySelection(baseSelection)).toEqual([
      { value: 'other', label: 'Other' },
      { value: 'picking_entry', label: 'Inventory Transfer' },
    ]);
  });

  test('the base selection order is kept', () => {
    const result = extendAnalyticLineCategorySelection([
      { value: 'other', label: 'Other' },
      { value: 'manufacturing', label: 'Manufacturing' },
    ]);
    expect(result.map((entry) => entry.value)).toEqual(['other', 'manufacturing', 'picking_entry']);
  });

  test('the added entry is the picking entry category', () => {
    expect(ANALYTIC_LINE_CATEGORY_ADDITIONS).toEqual([
      { value: PICKING_ENTRY_CATEGORY, label: 'Inventory Transfer' },
    ]);
    expect(PICKING_ENTRY_CATEGORY).toBe('picking_entry');
  });

  test('each call returns a fresh array and does not mutate the base', () => {
    const base = [...baseSelection];
    const first = extendAnalyticLineCategorySelection(base);
    const second = extendAnalyticLineCategorySelection(base);
    expect(first).not.toBe(second);
    expect(base).toEqual([...baseSelection]);
  });
});
