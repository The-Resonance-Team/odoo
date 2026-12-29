import { describe, expect, test } from 'bun:test';

import {
  computeCompletedTaskPercentage,
  computeIsProductMilestone,
  computeMilestoneCount,
  computeOriginFromTask,
  computeProjectRequired,
  computeShowProjectAndTaskButton,
  computeVisibleProject,
  getFirstServiceLine,
  sortLinesBySequence,
} from '../index';

// Odoo 20 source: sale_project/models/sale_order.py:15-127, :257-311.
// Odoo cases: test_sale_project.py::test_project_required is not shipped but
// the compute is exercised through confirmation tests; test_compute_project_and_task_button
// asserts the project button visibility; test_action_view_project_ids asserts
// the default sale line selection.

const line = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  sequence: 1,
  productType: 'service',
  isService: true,
  serviceTracking: 'no',
  taskId: null as bigint | null,
  productProjectId: null as bigint | null,
  productServicePolicy: 'ordered_prepaid',
  isProductLine: true,
  ...overrides,
});

describe('project required (sale_order.py:40-56)', () => {
  test('a global task line without task or global project requires a project', () => {
    expect(computeProjectRequired([line(), line({ serviceTracking: 'task_global_project' })])).toBe(
      true,
    );
  });

  test('a line that creates its own project needs no project field', () => {
    expect(
      computeProjectRequired([
        line({ serviceTracking: 'task_global_project' }),
        line({ serviceTracking: 'task_in_project' }),
      ]),
    ).toBe(false);
    expect(computeProjectRequired([line({ serviceTracking: 'project_only' })])).toBe(false);
  });

  test('an existing task or product project satisfies the global line', () => {
    expect(
      computeProjectRequired([line({ serviceTracking: 'task_global_project', taskId: 5n })]),
    ).toBe(false);
    expect(
      computeProjectRequired([
        line({ serviceTracking: 'task_global_project', productProjectId: 6n }),
      ]),
    ).toBe(false);
  });

  test('no line at all does not require a project', () => {
    expect(computeProjectRequired([])).toBe(false);
  });
});

describe('counts and visibility (sale_order.py:58-127)', () => {
  test('milestones are summed over the order lines', () => {
    const counts = computeMilestoneCount(
      new Map([
        [1n, [10n, 11n]],
        [2n, [12n]],
      ]),
      [
        { saleLineId: 10n, count: 2 },
        { saleLineId: 12n, count: 1 },
      ],
    );
    expect(counts.get(1n)).toBe(2);
    expect(counts.get(2n)).toBe(1);
  });

  test('a milestone-invoiced product makes the order a milestone order', () => {
    expect(computeIsProductMilestone(['delivered_manual', 'delivered_milestones'])).toBe(true);
    expect(computeIsProductMilestone(['delivered_manual'])).toBe(false);
  });

  test('the project button follows the count, the create button the manager group', () => {
    expect(computeShowProjectAndTaskButton(2, false)).toEqual({
      showProjectButton: true,
      showCreateProjectButton: false,
    });
    expect(computeShowProjectAndTaskButton(0, true)).toEqual({
      showProjectButton: false,
      showCreateProjectButton: true,
    });
  });

  test('only task_in_project products show the project field', () => {
    expect(computeVisibleProject(['task_global_project', 'task_in_project'])).toBe(true);
    expect(computeVisibleProject(['project_only'])).toBe(false);
    expect(computeVisibleProject([])).toBe(false);
  });
});

describe('task percentage and defaults (sale_order.py:15-21, :309-323)', () => {
  test('the completed percentage is a ratio and 0 without tasks', () => {
    expect(computeCompletedTaskPercentage(4, 2)).toBe(0.5);
    expect(computeCompletedTaskPercentage(0, 0)).toBe(0);
  });

  test('the first service line is selected or null', () => {
    expect(getFirstServiceLine([{ isService: false }, { isService: true, id: 2n }])).toEqual({
      isService: true,
      id: 2n,
    });
    expect(getFirstServiceLine([{ isService: false }])).toBeNull();
  });

  test('the origin names the task only when the field is requested and set', () => {
    expect(computeOriginFromTask(['origin'], 5n, 'Task')).toBe('[Project] Task');
    expect(computeOriginFromTask(['name'], 5n, 'Task')).toBeUndefined();
    expect(computeOriginFromTask(['origin'], null, 'Task')).toBeUndefined();
  });

  test('sorting by sequence is stable', () => {
    const sorted = sortLinesBySequence([
      { sequence: 2, id: 1n },
      { sequence: 1, id: 2n },
      { sequence: 2, id: 3n },
    ]);
    expect(sorted.map((entry) => entry.id)).toEqual([2n, 1n, 3n]);
  });
});
