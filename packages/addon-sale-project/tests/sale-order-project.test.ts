import { describe, expect, test } from 'bun:test';

import {
  buildCreateProjectContext,
  computeProjectIds,
  getMilestoneActionDefaults,
  planViewProjectAction,
  selectCreateProjectSaleLine,
  selectViewProjectSaleLine,
} from '../index';

// Odoo 20 source: sale_project/models/sale_order.py:129-284. Odoo cases:
// test_sale_project.py::test_exclude_archived_projects_in_stat_btn_related_view
// (project_count excludes archived projects), test_action_view_project_ids
// (default sale line from the sorted lines), test_compute_project_and_task_button
// (project button from project_count) and test_create_project_on_fly.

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

describe('computeProjectIds (sale_order.py:129-146)', () => {
  test('the union keeps id order and counts active readable projects', () => {
    const result = computeProjectIds({
      orderId: 1n,
      originOrderId: null,
      orderProjectId: 20n,
      serviceLineProductProjectIds: [30n],
      orderLineProjectIds: [40n],
      linkedProjects: [
        { id: 50n, saleOrderId: 1n, reinvoicedSaleOrderId: null, active: true, readable: true },
        { id: 60n, saleOrderId: null, reinvoicedSaleOrderId: 1n, active: false, readable: true },
        { id: 70n, saleOrderId: 2n, reinvoicedSaleOrderId: null, active: true, readable: true },
        { id: 80n, saleOrderId: 1n, reinvoicedSaleOrderId: null, active: true, readable: false },
      ],
    });
    expect(result.projectIds).toEqual([20n, 30n, 40n, 50n, 60n]);
    expect(result.projectCount).toBe(4);
  });

  test('uses the origin id for an unsaved order', () => {
    const result = computeProjectIds({
      orderId: 0n,
      originOrderId: 9n,
      orderProjectId: null,
      serviceLineProductProjectIds: [],
      orderLineProjectIds: [],
      linkedProjects: [
        { id: 50n, saleOrderId: 9n, reinvoicedSaleOrderId: null, active: true, readable: true },
        { id: 51n, saleOrderId: 8n, reinvoicedSaleOrderId: null, active: true, readable: true },
      ],
    });
    expect(result.projectIds).toEqual([50n]);
  });
});

describe('default sale line selection (sale_order.py:182-255)', () => {
  test('the create action takes the first product service line by sequence', () => {
    const lines = [
      line({ id: 1n, sequence: 2 }),
      line({ id: 2n, sequence: 1 }),
      line({ id: 3n, sequence: 0, isProductLine: false }),
    ];
    expect(selectCreateProjectSaleLine(lines)?.id).toBe(2n);
    expect(selectCreateProjectSaleLine([line({ productType: 'consu' })])).toBeNull();
  });

  test('the view action takes the first service line even without product filtering', () => {
    const lines = [
      line({ id: 1n, sequence: 2 }),
      line({ id: 2n, sequence: 1, isProductLine: false }),
    ];
    expect(selectViewProjectSaleLine(lines)?.id).toBe(2n);
    expect(selectViewProjectSaleLine([line({ productType: 'consu' })])).toBeNull();
  });
});

describe('action contexts (sale_order.py:182-284)', () => {
  test('the create-project context carries the defaults and milestone flags', () => {
    const context = buildCreateProjectContext({
      orderId: 1n,
      orderName: 'S0001',
      partnerId: 3n,
      partnerCommercialCompanyName: 'Acme',
      companyId: 2n,
      userId: 7n,
      defaultSaleLine: line({ productServicePolicy: 'delivered_milestones' }),
      servicePolicies: ['ordered_prepaid', 'delivered_milestones'],
    });
    expect(context).toEqual({
      defaultSaleOrderId: 1n,
      defaultReinvoicedSaleOrderId: 1n,
      defaultSaleLineId: 1n,
      defaultPartnerId: 3n,
      defaultUserIds: [7n],
      defaultAllowBillable: 1,
      hideAllowBillable: true,
      defaultCompanyId: 2n,
      generateMilestone: true,
      defaultName: 'S0001 - Acme',
      defaultAllowMilestones: true,
      saleCompanyId: 2n,
    });
  });

  test('without a milestone line the flags are false', () => {
    const context = buildCreateProjectContext({
      orderId: 1n,
      orderName: 'S0001',
      partnerId: null,
      partnerCommercialCompanyName: 'Acme',
      companyId: null,
      userId: 7n,
      defaultSaleLine: null,
      servicePolicies: [],
    });
    expect(context.generateMilestone).toBe(false);
    expect(context.defaultAllowMilestones).toBe(false);
    expect(context.defaultSaleLineId).toBeNull();
  });

  test('one project opens the task list with the project prefilled', () => {
    const plan = planViewProjectAction({
      projectIds: [5n],
      orderId: 1n,
      partnerShippingId: 7n,
      partnerId: 8n,
      userId: 9n,
      defaultSaleLineId: 10n,
      baseContext: {},
    });
    expect(plan).toEqual({
      mode: 'single',
      projectId: 5n,
      context: {
        active_id: 5n,
        default_partner_id: 7n,
        default_project_id: 5n,
        default_sale_line_id: 10n,
        default_user_ids: [9n],
        search_default_sale_order_id: 1n,
      },
    });
  });

  test('several projects open the filtered project list', () => {
    const plan = planViewProjectAction({
      projectIds: [5n, 6n],
      orderId: 1n,
      partnerShippingId: null,
      partnerId: 8n,
      userId: 9n,
      defaultSaleLineId: 10n,
      baseContext: { keep: 'me' },
    });
    expect(plan.mode).toBe('multi');
    if (plan.mode !== 'multi') return;
    expect(plan.domain).toEqual({
      op: 'or',
      operands: [
        { field: 'sale_order_id', operator: '=', value: 1n },
        { field: 'id', operator: 'in', value: [5n, 6n] },
      ],
    });
    expect(plan.context).toEqual({
      keep: 'me',
      default_partner_id: 8n,
      default_reinvoiced_sale_order_id: 1n,
      default_sale_line_id: 10n,
      default_allow_billable: 1,
      from_sale_order_action: true,
    });
  });

  test('the milestone action defaults take the first project and milestone line', () => {
    expect(
      getMilestoneActionDefaults(
        [5n, 6n],
        [
          line({ id: 1n, sequence: 2 }),
          line({ id: 2n, sequence: 1, productServicePolicy: 'delivered_milestones' }),
        ],
      ),
    ).toEqual({ defaultProjectId: 5n, defaultSaleLineId: 2n });
    expect(getMilestoneActionDefaults([], [])).toEqual({
      defaultProjectId: null,
      defaultSaleLineId: null,
    });
  });
});
