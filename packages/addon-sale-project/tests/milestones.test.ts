import { describe, expect, test } from 'bun:test';

import {
  allMilestonePercentagesZero,
  computeMilestonesQtyDelivered,
  computeProductUomQty,
  computeQuantityPercentage,
  getMilestoneFieldsToExport,
  planMilestoneHandling,
  selectDefaultMilestoneSaleLine,
} from '../index';

// Odoo 20 source: sale_project/models/project_milestone.py:10-54 and
// sale_project/models/sale_order_line.py:73-93. Odoo cases:
// sale_project/tests/test_so_line_milestones.py
//   test_reached_milestones_delivered_quantity: sol1 20 qty, 50% -> 10;
//     sol2 30 qty, 20% -> 6, then +40% -> 18
//   test_update_reached_milestone_quantity: 50% -> 10, 75% -> 15
//   test_remove_reached_milestone: back to 0
//   test_compute_qty_milestone keeps the percentage/quantity ratio
//   test_default_values_milestone picks the first SOL of the project's SO.

describe('milestone quantities (project_milestone.py:39-50)', () => {
  test('the percentage is the milestone quantity over the ordered quantity', () => {
    expect(computeQuantityPercentage(10, 20)).toBe(0.5);
    expect(computeQuantityPercentage(6, 30)).toBeCloseTo(0.2);
  });

  test('a zero ordered quantity yields 0 like Python and', () => {
    expect(computeQuantityPercentage(5, 0)).toBe(0);
  });

  test('the quantity is the percentage of the ordered quantity', () => {
    expect(computeProductUomQty(0.5, 20)).toBe(10);
    expect(computeProductUomQty(0, 20)).toBe(20);
  });

  test('the ratio is unchanged when either side is recomputed', () => {
    const ratio = computeQuantityPercentage(10, 20);
    expect(computeQuantityPercentage(computeProductUomQty(0.75, 20), 20)).toBe(ratio * 1.5);
    expect(computeQuantityPercentage(computeProductUomQty(0.5, 40), 40)).toBe(ratio);
  });
});

describe('delivered quantity from reached milestones (sale_order_line.py:77-93)', () => {
  test('the reached percentages are summed and multiplied by the ordered quantity', () => {
    expect(computeMilestonesQtyDelivered(20, [0.5])).toBe(10);
    expect(computeMilestonesQtyDelivered(30, [0.2])).toBeCloseTo(6);
    expect(computeMilestonesQtyDelivered(30, [0.2, 0.4])).toBeCloseTo(18);
  });

  test('no reached milestone delivers nothing', () => {
    expect(computeMilestonesQtyDelivered(20, [])).toBe(0);
  });

  test('all zero percentages is the check used before splitting a template', () => {
    expect(allMilestonePercentagesZero([0, 0.001])).toBe(true);
    expect(allMilestonePercentagesZero([0, 0.5])).toBe(false);
    expect(allMilestonePercentagesZero([])).toBe(true);
  });
});

describe('default milestone sale line (project_milestone.py:10-25)', () => {
  const saleLines = [
    { id: 11n, qtyDeliveredMethod: 'manual', orderId: 1n },
    { id: 12n, qtyDeliveredMethod: 'milestones', orderId: 1n },
    { id: 13n, qtyDeliveredMethod: 'milestones', orderId: 1n },
  ];

  test('the context sale line is kept only when it is a milestones line', () => {
    expect(
      selectDefaultMilestoneSaleLine({
        defaultSaleLineId: 12n,
        defaultProjectId: null,
        projectSaleOrderId: null,
        saleLines,
      }),
    ).toBe(12n);
    expect(
      selectDefaultMilestoneSaleLine({
        defaultSaleLineId: 11n,
        defaultProjectId: null,
        projectSaleOrderId: null,
        saleLines,
      }),
    ).toBeNull();
  });

  test('otherwise the first milestones line of the project sale order is used', () => {
    expect(
      selectDefaultMilestoneSaleLine({
        defaultSaleLineId: null,
        defaultProjectId: 5n,
        projectSaleOrderId: 1n,
        saleLines,
      }),
    ).toBe(12n);
  });

  test('without a project or matching order line there is no default', () => {
    expect(
      selectDefaultMilestoneSaleLine({
        defaultSaleLineId: null,
        defaultProjectId: null,
        projectSaleOrderId: null,
        saleLines,
      }),
    ).toBeNull();
    expect(
      selectDefaultMilestoneSaleLine({
        defaultSaleLineId: null,
        defaultProjectId: 5n,
        projectSaleOrderId: 2n,
        saleLines,
      }),
    ).toBeNull();
  });

  test('the export fields are extended', () => {
    expect(getMilestoneFieldsToExport(['name'])).toEqual([
      'name',
      'allow_billable',
      'quantity_percentage',
      'sale_line_display_name',
    ]);
  });
});

describe('milestone handling plan (sale_order_line.py:422-441)', () => {
  // Odoo cases: test_so_line_milestones.py
  //   test_project_template_with_milestones: 4 free template milestones of a
  //     20-qty line get 25% each
  //   test_project_template_with_custom_milestones: non-zero percentages are kept
  //   test_project_template_with_milestones_multiple_products: a second product
  //     creates one more milestone when none is free
  //   test_milestone_not_overridden_when_task_template_has_milestone: the task
  //     keeps its milestone
  const base = {
    servicePolicy: 'delivered_milestones',
    saleLineProjectAllowMilestones: false,
    projectMilestones: [],
    productUomQty: 20,
    label: 'Milestone Product',
    saleLineId: 7n,
    projectId: 5n,
    orderProjectId: 6n,
    taskId: null,
    taskMilestoneId: null,
  };

  test('a non-milestone policy does nothing', () => {
    expect(planMilestoneHandling({ ...base, servicePolicy: 'ordered_prepaid' })).toBeNull();
  });

  test('free milestones with zero percentages split the ordered quantity', () => {
    const plan = planMilestoneHandling({
      ...base,
      projectMilestones: [
        { id: 1n, saleLineId: null, quantityPercentage: 0 },
        { id: 2n, saleLineId: null, quantityPercentage: 0 },
        { id: 3n, saleLineId: null, quantityPercentage: 0 },
        { id: 4n, saleLineId: null, quantityPercentage: 0 },
      ],
    });
    expect(plan).toEqual({
      setProjectAllowMilestones: true,
      existingMilestoneUpdate: {
        milestoneIds: [1n, 2n, 3n, 4n],
        saleLineId: 7n,
        productUomQty: 5,
      },
      createMilestone: null,
      assignCreatedMilestoneToTask: false,
    });
  });

  test('custom percentages are kept and no quantity is written', () => {
    const plan = planMilestoneHandling({
      ...base,
      saleLineProjectAllowMilestones: true,
      projectMilestones: [{ id: 1n, saleLineId: null, quantityPercentage: 0.4 }],
    });
    expect(plan?.setProjectAllowMilestones).toBe(false);
    expect(plan?.existingMilestoneUpdate).toEqual({ milestoneIds: [1n], saleLineId: 7n });
  });

  test('a milestone already linked to a sale line is not free', () => {
    const plan = planMilestoneHandling({
      ...base,
      projectMilestones: [{ id: 1n, saleLineId: 9n, quantityPercentage: 0.5 }],
    });
    expect(plan?.existingMilestoneUpdate).toBeNull();
    expect(plan?.createMilestone).toEqual({
      name: 'Milestone Product',
      projectId: 5n,
      quantityPercentage: 1,
    });
  });

  test('the created milestone falls back to the order project', () => {
    expect(planMilestoneHandling({ ...base, projectId: null })?.createMilestone?.projectId).toBe(
      6n,
    );
  });

  test('a task without milestone takes the created one', () => {
    expect(planMilestoneHandling({ ...base, taskId: 3n })?.assignCreatedMilestoneToTask).toBe(true);
    expect(
      planMilestoneHandling({ ...base, taskId: 3n, taskMilestoneId: 4n })
        ?.assignCreatedMilestoneToTask,
    ).toBe(false);
    expect(planMilestoneHandling(base)?.assignCreatedMilestoneToTask).toBe(false);
  });
});
