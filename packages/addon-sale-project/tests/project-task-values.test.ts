import { describe, expect, test } from 'bun:test';

import {
  countProjectGeneratingLines,
  getProjectAccountVals,
  prepareProjectValues,
  prepareTaskTemplateValues,
  prepareTaskValues,
} from '../index';

// Odoo 20 source: sale_project/models/sale_order_line.py:182-298. Odoo cases:
// test_sale_project.py::test_sale_order_with_project_task (task names and
// descriptions), test_generated_project_stages and the template-hour tests
// test_template_hours_applied_and_fallback_hours_used_for_additional_tasks,
// test_allocated_hours_computed_from_quantity_when_template_hours_missing and
// test_zero_hours_assigned_when_service_policy_is_manual.

describe('project creation values (sale_order_line.py:182-249)', () => {
  const input = {
    clientOrderRef: null,
    orderName: 'S0001',
    partnerCompanyName: 'Mur en béton',
    orderState: 'sale',
    saleLineId: 5n,
    analyticAccountId: 7n,
    partnerId: 3n,
    companyId: 2n,
    projectTemplateUserId: 4n,
  };

  test('a confirmed order links the sale line', () => {
    expect(prepareProjectValues(input)).toEqual({
      name: 'S0001 - Mur en béton',
      accountId: 7n,
      partnerId: 3n,
      active: true,
      companyId: 2n,
      allowBillable: true,
      userId: 4n,
      saleLineId: 5n,
    });
  });

  test('a draft order does not link the sale line', () => {
    const values = prepareProjectValues({ ...input, orderState: 'draft' });
    expect(values).not.toHaveProperty('saleLineId');
  });

  test('the client reference prefixes the name', () => {
    expect(prepareProjectValues({ ...input, clientOrderRef: 'PO-9' }).name).toBe(
      'PO-9 - S0001 - Mur en béton',
    );
  });

  test('the other plan accounts are copied except the main account and empties', () => {
    expect(
      getProjectAccountVals(
        ['account_id', 'plan_a', 'plan_b', 'plan_c'],
        new Map([
          ['account_id', 1n],
          ['plan_a', 2n],
          ['plan_b', null],
        ]),
      ),
    ).toEqual({ plan_a: 2n });
  });

  test('only project-generating lines are counted', () => {
    expect(
      countProjectGeneratingLines([
        { serviceTracking: 'project_only' },
        { serviceTracking: 'task_in_project' },
        { serviceTracking: 'task_global_project' },
        { serviceTracking: 'no' },
      ]),
    ).toBe(2);
  });
});

describe('task creation values (sale_order_line.py:251-275)', () => {
  const input = {
    project: { id: 1n, saleLineId: null, companyId: 2n },
    order: { id: 3n, name: 'S0001', partnerId: 4n },
    saleLine: {
      id: 5n,
      name: 'Description for global task.',
      productDisplayName: 'Service',
      productServiceType: 'manual',
      productUomQty: 10,
    },
  };

  test('a single-line description is the task title and the order prefixes it', () => {
    expect(prepareTaskValues(input)).toEqual({
      name: 'S0001 - Description for global task.',
      allocatedHours: 10,
      partnerId: 4n,
      description: '',
      projectId: 1n,
      saleLineId: 5n,
      saleOrderId: 3n,
      companyId: 2n,
      userIds: false,
    });
  });

  test('a project with a sale line keeps the bare title', () => {
    expect(
      prepareTaskValues({ ...input, project: { ...input.project, saleLineId: 9n } }).name,
    ).toBe('Description for global task.');
  });

  test('a milestone service allocates no hours', () => {
    expect(
      prepareTaskValues({
        ...input,
        saleLine: { ...input.saleLine, productServiceType: 'milestones' },
      }).allocatedHours,
    ).toBe(0);
  });

  test('a multi-line description uses the product name and joined parts', () => {
    const values = prepareTaskValues({
      ...input,
      saleLine: { ...input.saleLine, name: 'first\nsecond' },
    });
    expect(values.name).toBe('S0001 - Service');
    expect(values.description).toBe('first<br/>second');
  });
});

describe('task template values (sale_order_line.py:281-298)', () => {
  const input = {
    template: { id: 10n, name: 'Template', allocatedHours: 20 },
    project: { id: 1n, partnerCommercialCompanyName: 'Project partner' },
    order: { id: 2n, name: 'S0001', partnerCommercialCompanyName: 'Order partner' },
    saleLineId: 5n,
    orderLines: [
      { taskTemplateId: 10n, servicePolicy: 'ordered_prepaid', convertedQty: 2 },
      { taskTemplateId: 10n, servicePolicy: 'delivered_manual', convertedQty: 3 },
      { taskTemplateId: 11n, servicePolicy: 'ordered_prepaid', convertedQty: 4 },
    ],
  };

  test('the template hours win', () => {
    expect(prepareTaskTemplateValues(input)).toEqual({
      name: 'S0001 - Project partner - Template',
      allocatedHours: 20,
      projectId: 1n,
      saleLineId: 5n,
      saleOrderId: 2n,
    });
  });

  test('without template hours the accepted policy quantities are summed', () => {
    // Only ordered_prepaid is accepted, and only for this template: 2 hours.
    expect(
      prepareTaskTemplateValues({
        ...input,
        template: { ...input.template, allocatedHours: 0 },
      }).allocatedHours,
    ).toBe(2);
  });

  test('the project partner falls back to the order partner', () => {
    expect(
      prepareTaskTemplateValues({
        ...input,
        project: { ...input.project, partnerCommercialCompanyName: null },
      }).name,
    ).toBe('S0001 - Order partner - Template');
  });
});
