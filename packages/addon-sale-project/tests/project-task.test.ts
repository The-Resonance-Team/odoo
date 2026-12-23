import { describe, expect, test } from 'bun:test';

import {
  computeTaskSaleLine,
  computeTaskSaleOrderId,
  inverseTaskPartnerId,
  shouldKeepTaskPartner,
} from '../index';

// Odoo 20 source: sale_project/models/project_task.py. Odoo cases:
// test_sale_project.py::test_task_compute_sale_order_id (partner_id,
// partner_invoice_id and partner_shipping_id match; an unrelated partner does
// not), test_links_with_sale_order_line and test_child_tasks.py (sale line from
// parent/milestone/project), test_so_line_milestones.py::test_compute_sale_line_in_task.

describe('sale order on a task (project_task.py:76-98)', () => {
  const order = {
    id: 100n,
    partnerId: 7n,
    consistentCommercialPartnerIds: [7n, 8n],
  };
  const base = {
    allowBillable: true,
    saleLineId: 5n,
    saleLineOrderId: 100n,
    projectSaleOrderId: null,
    projectReinvoicedSaleOrderId: null,
    currentSaleOrderId: null,
    partnerId: null,
    saleOrdersById: new Map([
      [100n, order],
      [101n, { ...order, id: 101n }],
    ]),
  };

  test('the sale line order wins and fills a missing partner', () => {
    expect(computeTaskSaleOrderId(base)).toEqual({ saleOrderId: 100n, partnerId: 7n });
  });

  test('a partner matching any order partner keeps the order', () => {
    expect(computeTaskSaleOrderId({ ...base, partnerId: 8n })).toEqual({
      saleOrderId: 100n,
      partnerId: 8n,
    });
  });

  test('an unrelated partner clears the order but keeps the partner', () => {
    expect(computeTaskSaleOrderId({ ...base, partnerId: 9n })).toEqual({
      saleOrderId: null,
      partnerId: 9n,
    });
  });

  test('the project order is the fallback chain', () => {
    expect(
      computeTaskSaleOrderId({
        ...base,
        saleLineOrderId: null,
        projectSaleOrderId: 101n,
      }),
    ).toEqual({ saleOrderId: 101n, partnerId: 7n });
    expect(
      computeTaskSaleOrderId({
        ...base,
        saleLineOrderId: null,
        projectReinvoicedSaleOrderId: 101n,
      }).saleOrderId,
    ).toBe(101n);
    expect(
      computeTaskSaleOrderId({ ...base, saleLineOrderId: null, currentSaleOrderId: 101n })
        .saleOrderId,
    ).toBe(101n);
  });

  test('a non-billable or line-less task has no order', () => {
    expect(computeTaskSaleOrderId({ ...base, allowBillable: false, partnerId: 3n })).toEqual({
      saleOrderId: null,
      partnerId: 3n,
    });
    expect(computeTaskSaleOrderId({ ...base, saleLineId: null })).toEqual({
      saleOrderId: null,
      partnerId: null,
    });
  });
});

describe('sale line and partner computes (project_task.py:100-151)', () => {
  test('only billable tasks keep a partner', () => {
    expect(
      shouldKeepTaskPartner({ allowBillable: true, isNew: false, parentAllowBillable: false }),
    ).toBe(true);
    expect(
      shouldKeepTaskPartner({ allowBillable: false, isNew: true, parentAllowBillable: true }),
    ).toBe(true);
    expect(
      shouldKeepTaskPartner({ allowBillable: false, isNew: true, parentAllowBillable: false }),
    ).toBe(false);
    expect(
      shouldKeepTaskPartner({ allowBillable: false, isNew: false, parentAllowBillable: true }),
    ).toBe(false);
  });

  const base = {
    allowBillable: true,
    parentAllowBillable: false,
    saleLineId: null,
    parentSaleLineId: null,
    parentPartnerCommercialId: null,
    partnerCommercialId: 1n,
    milestoneSaleLineId: null,
    projectSaleLineId: null,
    projectPartnerCommercialId: null,
  };

  test('a non-billable task and parent clear the line', () => {
    expect(computeTaskSaleLine({ ...base, allowBillable: false })).toBeNull();
  });

  test('an existing line is kept', () => {
    expect(computeTaskSaleLine({ ...base, saleLineId: 9n })).toBe(9n);
  });

  test('the parent line is used first when the commercial partner matches', () => {
    expect(
      computeTaskSaleLine({
        ...base,
        parentSaleLineId: 10n,
        parentPartnerCommercialId: 1n,
        milestoneSaleLineId: 11n,
      }),
    ).toBe(10n);
    expect(
      computeTaskSaleLine({
        ...base,
        parentSaleLineId: 10n,
        parentPartnerCommercialId: 2n,
        milestoneSaleLineId: 11n,
      }),
    ).toBe(11n);
  });

  test('the milestone line comes before the project line', () => {
    expect(
      computeTaskSaleLine({
        ...base,
        milestoneSaleLineId: 11n,
        projectSaleLineId: 12n,
        projectPartnerCommercialId: 1n,
      }),
    ).toBe(11n);
  });

  test('the project line is used only with the same commercial partner', () => {
    expect(
      computeTaskSaleLine({ ...base, projectSaleLineId: 12n, projectPartnerCommercialId: 1n }),
    ).toBe(12n);
    expect(
      computeTaskSaleLine({ ...base, projectSaleLineId: 12n, projectPartnerCommercialId: 2n }),
    ).toBeNull();
  });

  test('changing the customer outside the order partners unlinks both', () => {
    expect(
      inverseTaskPartnerId({
        saleOrderId: 100n,
        partnerCommercialId: 9n,
        consistentCommercialPartnerIds: [7n, 8n],
        saleLineId: 5n,
      }),
    ).toEqual({ saleOrderId: null, saleLineId: null });
    expect(
      inverseTaskPartnerId({
        saleOrderId: 100n,
        partnerCommercialId: 8n,
        consistentCommercialPartnerIds: [7n, 8n],
        saleLineId: 5n,
      }),
    ).toEqual({ saleOrderId: 100n, saleLineId: 5n });
    expect(
      inverseTaskPartnerId({
        saleOrderId: null,
        partnerCommercialId: 9n,
        consistentCommercialPartnerIds: [7n],
        saleLineId: 5n,
      }),
    ).toEqual({ saleOrderId: null, saleLineId: 5n });
  });
});
