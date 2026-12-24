import { describe, expect, test } from 'bun:test';

import { PURCHASE_REPORT_PROJECT_FIELD, withProjectColumn } from '../index';

// Odoo 20 source: odoo-old/addons/project_purchase/report/purchase_report.py.
//   project_id field :9
//   _select_list     :11-14
//   _groupby_list    :16-19
// project_purchase ships no test for the report at the pin.

describe('withProjectColumn (_select_list and _groupby_list, :11-19)', () => {
  test('the select list gets the order project column', () => {
    // :12-14: super()._select_list(table) + [table.order_id.project_id]
    const selectList = ['order_id', 'product_id'];
    expect(withProjectColumn(selectList, 'order_id.project_id')).toEqual([
      'order_id',
      'product_id',
      'order_id.project_id',
    ]);
  });

  test('the groupby list gets the order project id column', () => {
    // :17-19: super()._groupby_list(table) + [table.order_id.project_id.id]
    const groupbyList = ['price_unit', 'product_id'];
    expect(withProjectColumn(groupbyList, 'order_id.project_id.id')).toEqual([
      'price_unit',
      'product_id',
      'order_id.project_id.id',
    ]);
  });

  test('the base list is not mutated', () => {
    const selectList = ['order_id'];
    withProjectColumn(selectList, 'order_id.project_id');
    expect(selectList).toEqual(['order_id']);
  });

  test('the report project field is a readonly many2one', () => {
    expect(PURCHASE_REPORT_PROJECT_FIELD).toEqual({
      name: 'project_id',
      comodel: 'project.project',
      string: 'Project',
      readonly: true,
    });
  });
});
