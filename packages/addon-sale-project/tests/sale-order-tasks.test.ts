import { describe, expect, test } from 'bun:test';

import { computeTasksIds, getTasksIdsDomain } from '../index';

// Odoo 20 source: sale_project/models/sale_order.py:92-118, :179-180.
// Odoo cases: test_sale_project.py::test_compute_project_and_task_button
// asserts the task linked to an SO through its sale line, and
// test_sale_order_project_task_smartbutton asserts tasks without SO lines are
// not counted.

describe('computeTasksIds (sale_order.py:92-118)', () => {
  test('groups fill tasks, counts and closed counts; other orders are cleared', () => {
    const result = computeTasksIds(
      [1n, 2n, 3n],
      [
        { saleOrderId: 1n, state: '1_done', taskIds: [1n, 2n], count: 2 },
        { saleOrderId: 1n, state: '01_in_progress', taskIds: [3n], count: 1 },
        { saleOrderId: 2n, state: '1_canceled', taskIds: [4n], count: 1 },
        { saleOrderId: null, state: '1_done', taskIds: [5n, 6n], count: 2 },
      ],
      new Map([
        [5n, 2n],
        [6n, null],
      ]),
    );
    expect(result.get(1n)).toEqual({ tasksIds: [1n, 2n, 3n], tasksCount: 3, closedTaskCount: 2 });
    expect(result.get(2n)).toEqual({ tasksIds: [4n, 5n], tasksCount: 2, closedTaskCount: 2 });
    expect(result.get(3n)).toEqual({ tasksIds: [], tasksCount: 0, closedTaskCount: 0 });
  });

  test('a task found twice is linked once but counted each time, like the many2many link', () => {
    const result = computeTasksIds(
      [1n],
      [
        { saleOrderId: 1n, state: '01_in_progress', taskIds: [1n], count: 1 },
        { saleOrderId: null, state: '1_done', taskIds: [1n], count: 1 },
      ],
      new Map([[1n, 1n]]),
    );
    expect(result.get(1n)?.tasksIds).toEqual([1n]);
    expect(result.get(1n)?.tasksCount).toBe(2);
    expect(result.get(1n)?.closedTaskCount).toBe(1);
  });

  test('the closed state list can be overridden', () => {
    const result = computeTasksIds(
      [1n],
      [{ saleOrderId: 1n, state: 'done', taskIds: [1n], count: 1 }],
      new Map(),
      ['done'],
    );
    expect(result.get(1n)?.closedTaskCount).toBe(1);
  });
});

describe('getTasksIdsDomain (sale_order.py:179-180)', () => {
  test('the leaves carry the lines, orders and template filters', () => {
    expect(getTasksIdsDomain([10n], [1n])).toEqual({
      isTemplate: { field: 'is_template', operator: '=', value: false },
      hasProject: { field: 'project_id', operator: '!=', value: false },
      lineOrOrder: [
        { field: 'sale_line_id', operator: 'in', value: [10n] },
        { field: 'sale_order_id', operator: 'in', value: [1n] },
      ],
      hasNoTemplateAncestor: { field: 'has_template_ancestor', operator: '=', value: false },
    });
  });
});
