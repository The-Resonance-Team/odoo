// Odoo 20 source: odoo-old/addons/crm_sale_project/models/sale_order.py:7-17
// (sale.order create). Odoo case: test_crm_sale_project.py
// test_sale_order_project_opportunity_link asserts both opportunity projects
// are reinvoiced by the first sale order.
import { describe, expect, test } from 'bun:test';

import { planSaleOrderProjectLink, type ReinvoiceProject } from '../index';

function project(id: bigint, reinvoicedSaleOrderId: bigint | null = null): ReinvoiceProject {
  return { id, reinvoicedSaleOrderId };
}

const base = {
  isSaleOrderContext: true,
  saleOrderIds: [10n, 12n],
  hasProjectUserGroup: true,
  opportunityProjectIds: [1n, 2n],
  projects: [project(1n), project(2n)],
};

describe('planSaleOrderProjectLink (sale_order.py:7-17)', () => {
  test('links every opportunity project without a reinvoiced order to the first sale order', () => {
    // test_sale_order_project_opportunity_link: projects[0] and projects[1]
    // both get so1.
    expect(planSaleOrderProjectLink(base)).toEqual({
      projectIds: [1n, 2n],
      values: { reinvoicedSaleOrderId: 10n },
    });
  });

  test('already reinvoiced projects are filtered out', () => {
    expect(planSaleOrderProjectLink({ ...base, projects: [project(1n, 9n), project(2n)] })).toEqual(
      { projectIds: [2n], values: { reinvoicedSaleOrderId: 10n } },
    );
  });

  test('the plan keeps project_ids order, not the projects array order', () => {
    expect(planSaleOrderProjectLink({ ...base, projects: [project(2n), project(1n)] })).toEqual({
      projectIds: [1n, 2n],
      values: { reinvoicedSaleOrderId: 10n },
    });
  });

  test('without the is_sale_order context nothing is written', () => {
    expect(planSaleOrderProjectLink({ ...base, isSaleOrderContext: false })).toBeNull();
  });

  test('without a created sale order nothing is written', () => {
    expect(planSaleOrderProjectLink({ ...base, saleOrderIds: [] })).toBeNull();
  });

  test('without the project user group nothing is written', () => {
    expect(planSaleOrderProjectLink({ ...base, hasProjectUserGroup: false })).toBeNull();
  });

  test('every project already reinvoiced means no write', () => {
    expect(
      planSaleOrderProjectLink({ ...base, projects: [project(1n, 9n), project(2n, 9n)] }),
    ).toBeNull();
  });

  test('a project id outside the opportunity projects is ignored', () => {
    expect(
      planSaleOrderProjectLink({
        ...base,
        opportunityProjectIds: [2n],
        projects: [project(1n), project(2n), project(3n)],
      }),
    ).toEqual({ projectIds: [2n], values: { reinvoicedSaleOrderId: 10n } });
  });
});
