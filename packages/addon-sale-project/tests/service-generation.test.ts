import { describe, expect, test } from 'bun:test';

import {
  type ServiceGenerationInput,
  type ServiceGenerationLine,
  type ServiceGenerationOperation,
  planServiceGeneration,
} from '../index';

// Odoo 20 source: sale_project/models/sale_order_line.py:320-421. Odoo cases:
// test_sale_project.py::test_so_confirmation_in_batch (one project per SO),
// test_so_confirmation_batch_task_template (one task per task template per SO),
// test_analytics_on_so_confirmation_no_project (one analytic account for
// several generated projects, SO project from the lowest (sequence, id)),
// test_global_project_service_takes_so_project_on_so_confirmation and
// test_analytics_on_so_confirmation_with_project_templates (one account per SO).

function line(
  overrides: Partial<ServiceGenerationLine> & { readonly id: bigint },
): ServiceGenerationLine {
  return {
    sequence: 1,
    orderId: 1n,
    isService: true,
    isOptional: false,
    productUomQty: 1,
    serviceTracking: 'task_in_project',
    projectTemplateId: null,
    taskTemplateId: null,
    projectId: null,
    taskId: null,
    globalProjectId: null,
    ...overrides,
  };
}

function plan(
  lines: readonly ServiceGenerationLine[],
  overrides: Partial<ServiceGenerationInput> = {},
) {
  return planServiceGeneration({
    lines,
    existingProjectLines: [],
    existingTemplateProjectLines: [],
    orderProjectIds: new Map(),
    orderProjectAccountIds: new Map(),
    ...overrides,
  });
}

function kinds(operations: readonly ServiceGenerationOperation[]): string[] {
  return operations.map((operation) => operation.kind);
}

describe('new project lines (sale_order_line.py:326-383)', () => {
  test('one project per sale order is created and reused', () => {
    const result = plan([line({ id: 10n }), line({ id: 11n, sequence: 2 })]);
    expect(result.operations).toEqual([
      { kind: 'ensure-order-account', orderId: 1n, existingAccountId: null },
      {
        kind: 'create-project',
        lineId: 10n,
        orderId: 1n,
        projectTemplateId: null,
      },
      {
        kind: 'set-order-project',
        orderId: 1n,
        project: { kind: 'generated', lineId: 10n },
      },
      { kind: 'create-task', lineId: 10n, project: { kind: 'generated', lineId: 10n } },
      { kind: 'handle-milestones', lineId: 10n },
      { kind: 'assign-line-project', lineId: 11n, project: { kind: 'generated', lineId: 10n } },
      { kind: 'create-task', lineId: 11n, project: { kind: 'generated', lineId: 10n } },
      { kind: 'handle-milestones', lineId: 11n },
    ]);
    expect(result.orderProjects.get(1n)).toEqual({ kind: 'generated', lineId: 10n });
  });

  test('different project templates create separate projects and share the account', () => {
    const result = plan([
      line({ id: 10n, projectTemplateId: 100n }),
      line({ id: 11n, sequence: 2, projectTemplateId: 200n }),
    ]);
    expect(kinds(result.operations)).toEqual([
      'ensure-order-account',
      'create-project',
      'set-order-project',
      'create-task',
      'handle-milestones',
      'create-project',
      'create-task',
      'handle-milestones',
    ]);
    expect(
      result.operations.filter((operation) => operation.kind === 'ensure-order-account'),
    ).toHaveLength(1);
    expect(result.orderProjects.get(1n)).toEqual({ kind: 'generated', lineId: 10n });
  });

  test('the same project template is created once', () => {
    const result = plan([
      line({ id: 10n, projectTemplateId: 100n }),
      line({ id: 11n, sequence: 2, projectTemplateId: 100n }),
    ]);
    expect(kinds(result.operations)).toEqual([
      'ensure-order-account',
      'create-project',
      'set-order-project',
      'create-task',
      'handle-milestones',
      'assign-line-project',
      'create-task',
      'handle-milestones',
    ]);
    expect(result.operations[5]).toEqual({
      kind: 'assign-line-project',
      lineId: 11n,
      project: { kind: 'generated', lineId: 10n },
    });
  });

  test('an existing project of the order is reused without creating one', () => {
    const result = plan([line({ id: 10n })], {
      existingProjectLines: [{ orderId: 1n, projectId: 50n, projectTemplateId: null }],
    });
    expect(kinds(result.operations)).toEqual([
      'assign-line-project',
      'create-task',
      'handle-milestones',
    ]);
    expect(result.operations[0]).toEqual({
      kind: 'assign-line-project',
      lineId: 10n,
      project: { kind: 'project', id: 50n },
    });
  });

  test('a line that already has a project keeps it silently', () => {
    const result = plan([line({ id: 10n, projectId: 70n })]);
    expect(kinds(result.operations)).toEqual(['create-task', 'handle-milestones']);
    expect(result.operations[0]).toEqual({
      kind: 'create-task',
      lineId: 10n,
      project: { kind: 'project', id: 70n },
    });
  });

  test('an order that already has a project keeps it', () => {
    const result = plan([line({ id: 10n })], { orderProjectIds: new Map([[1n, 80n]]) });
    expect(kinds(result.operations)).toEqual([
      'ensure-order-account',
      'create-project',
      'create-task',
      'handle-milestones',
    ]);
    expect(result.orderProjects.get(1n)).toEqual({ kind: 'project', id: 80n });
  });

  test('an existing order account is reused once', () => {
    const result = plan(
      [line({ id: 10n, projectTemplateId: 100n }), line({ id: 11n, projectTemplateId: 200n })],
      { orderProjectAccountIds: new Map([[1n, 99n]]) },
    );
    expect(result.operations[0]).toEqual({
      kind: 'ensure-order-account',
      orderId: 1n,
      existingAccountId: 99n,
    });
  });

  test('lines are processed by sequence then id', () => {
    const result = plan([
      line({ id: 11n, sequence: 2, projectTemplateId: 200n }),
      line({ id: 10n, sequence: 1, projectTemplateId: 100n }),
    ]);
    const created = result.operations.filter((operation) => operation.kind === 'create-project');
    expect(
      created.map((operation) => (operation.kind === 'create-project' ? operation.lineId : null)),
    ).toEqual([10n, 11n]);
  });

  test('a line with an existing task creates no task but still handles milestones', () => {
    const result = plan([line({ id: 10n, taskId: 5n })]);
    expect(kinds(result.operations)).toEqual([
      'ensure-order-account',
      'create-project',
      'set-order-project',
      'handle-milestones',
    ]);
  });

  test('project_only creates no task', () => {
    const result = plan([line({ id: 10n, serviceTracking: 'project_only' })]);
    expect(kinds(result.operations)).toEqual([
      'ensure-order-account',
      'create-project',
      'set-order-project',
      'handle-milestones',
    ]);
  });
});

describe('global project lines (sale_order_line.py:385-421)', () => {
  test('the order takes the global project and the task template is created once', () => {
    const result = plan([
      line({
        id: 10n,
        serviceTracking: 'task_global_project',
        globalProjectId: 60n,
        taskTemplateId: 70n,
      }),
      line({
        id: 11n,
        sequence: 2,
        serviceTracking: 'task_global_project',
        globalProjectId: 60n,
        taskTemplateId: 70n,
      }),
    ]);
    expect(result.operations).toEqual([
      { kind: 'set-order-project', orderId: 1n, project: { kind: 'project', id: 60n } },
      { kind: 'create-task', lineId: 10n, project: { kind: 'project', id: 60n } },
      { kind: 'handle-milestones', lineId: 10n },
      { kind: 'handle-milestones', lineId: 11n },
    ]);
    expect(result.orderProjects.get(1n)).toEqual({ kind: 'project', id: 60n });
  });

  test('a zero quantity still sets the order project but creates nothing', () => {
    const result = plan([
      line({
        id: 10n,
        serviceTracking: 'task_global_project',
        globalProjectId: 60n,
        productUomQty: 0,
      }),
    ]);
    expect(result.operations).toEqual([
      { kind: 'set-order-project', orderId: 1n, project: { kind: 'project', id: 60n } },
    ]);
  });

  test('without a global project the order project is the fallback', () => {
    const result = plan([line({ id: 10n, serviceTracking: 'task_global_project' })], {
      orderProjectIds: new Map([[1n, 80n]]),
    });
    expect(result.operations).toEqual([
      { kind: 'create-task', lineId: 10n, project: { kind: 'project', id: 80n } },
      { kind: 'handle-milestones', lineId: 10n },
    ]);
  });
});

describe('line filtering (sale_order_line.py:333-338)', () => {
  test('optional zero-quantity and non-service lines are ignored', () => {
    const result = plan([
      line({ id: 10n, isOptional: true, productUomQty: 0 }),
      line({ id: 11n, isService: false }),
      line({ id: 12n, serviceTracking: 'no' }),
    ]);
    expect(result.operations).toEqual([]);
  });

  test('an optional line with a quantity is kept', () => {
    const result = plan([line({ id: 10n, isOptional: true, productUomQty: 2 })]);
    expect(kinds(result.operations)[0]).toBe('ensure-order-account');
  });
});
