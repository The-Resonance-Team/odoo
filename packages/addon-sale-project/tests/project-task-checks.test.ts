import { describe, expect, test } from 'bun:test';

import {
  checkSaleLineType,
  computeDisplaySaleOrderButton,
  computeTaskToInvoice,
  getTaskPortalReadableFields,
  getTaskRatingPartner,
  getTaskTemplateDefaultContextWhitelist,
  isTaskProjectToMakeBillable,
  onchangeTaskPartnerId,
  planGroupExpandSalesOrders,
} from '../index';

// Odoo 20 source: sale_project/models/project_task.py:45-74, :153-253.

describe('checks and display (project_task.py:153-236)', () => {
  test('a re-invoiced expense cannot be linked', () => {
    const base = {
      hasSaleLine: true,
      isService: true,
      isExpense: false,
      orderName: 'S0001',
      productDisplayName: 'Expense',
    };
    expect(checkSaleLineType(base)).toBeNull();
    expect(checkSaleLineType({ ...base, isService: false })).toEqual({
      code: 'reinvoiced_expense',
      orderName: 'S0001',
      productDisplayName: 'Expense',
    });
    expect(checkSaleLineType({ ...base, isExpense: true })?.code).toBe('reinvoiced_expense');
    expect(checkSaleLineType({ ...base, hasSaleLine: false })).toBeNull();
  });

  test('the order button shows only for an accessible order', () => {
    expect(computeDisplaySaleOrderButton({ saleOrderId: 5n, accessibleSaleOrderIds: [5n] })).toBe(
      true,
    );
    expect(computeDisplaySaleOrderButton({ saleOrderId: 5n, accessibleSaleOrderIds: [6n] })).toBe(
      false,
    );
    expect(computeDisplaySaleOrderButton({ saleOrderId: null, accessibleSaleOrderIds: [5n] })).toBe(
      false,
    );
  });

  test('to invoice means an order not in no or invoiced', () => {
    expect(computeTaskToInvoice('to invoice')).toBe(true);
    expect(computeTaskToInvoice('no')).toBe(false);
    expect(computeTaskToInvoice('invoiced')).toBe(false);
    expect(computeTaskToInvoice(null)).toBe(false);
  });

  test('the rating partner falls back from task to order partner', () => {
    expect(getTaskRatingPartner(1n, 2n, 3n)).toBe(1n);
    expect(getTaskRatingPartner(null, 2n, 3n)).toBe(2n);
    expect(getTaskRatingPartner(null, null, 3n)).toBe(3n);
  });

  test('an empty partner takes the sale line partner onchange', () => {
    expect(onchangeTaskPartnerId(null, 7n)).toBe(7n);
    expect(onchangeTaskPartnerId(3n, 7n)).toBe(3n);
    expect(onchangeTaskPartnerId(null, null)).toBeNull();
  });
});

describe('domains, gantt and portal (project_task.py:45-74, :238-253)', () => {
  test('a task project is made billable only with a partner and a project', () => {
    expect(
      isTaskProjectToMakeBillable({ partnerId: 1n, allowBillable: false, projectId: 2n }),
    ).toBe(true);
    expect(
      isTaskProjectToMakeBillable({ partnerId: null, allowBillable: false, projectId: 2n }),
    ).toBe(false);
    expect(isTaskProjectToMakeBillable({ partnerId: 1n, allowBillable: true, projectId: 2n })).toBe(
      false,
    );
    expect(
      isTaskProjectToMakeBillable({ partnerId: 1n, allowBillable: false, projectId: null }),
    ).toBe(false);
  });

  test('the template context whitelist is extended', () => {
    expect(getTaskTemplateDefaultContextWhitelist(['a'])).toEqual([
      'a',
      'sale_line_id',
      'from_sale_order_action',
    ]);
  });

  test('gantt group expansion only searches with the gantt context and a sale order domain', () => {
    expect(
      planGroupExpandSalesOrders({
        hasGanttContext: false,
        domainHasSaleOrderField: true,
        searchedOrderIds: [1n],
        currentSaleOrderIds: [2n],
      }),
    ).toEqual([2n]);
    expect(
      planGroupExpandSalesOrders({
        hasGanttContext: true,
        domainHasSaleOrderField: false,
        searchedOrderIds: [1n],
        currentSaleOrderIds: [2n],
      }),
    ).toEqual([2n]);
    expect(
      planGroupExpandSalesOrders({
        hasGanttContext: true,
        domainHasSaleOrderField: true,
        searchedOrderIds: [],
        currentSaleOrderIds: [2n],
      }),
    ).toEqual([2n]);
    expect(
      planGroupExpandSalesOrders({
        hasGanttContext: true,
        domainHasSaleOrderField: true,
        searchedOrderIds: [1n],
        currentSaleOrderIds: [2n],
      }),
    ).toEqual([1n]);
  });

  test('the portal readable fields are extended', () => {
    const fields = getTaskPortalReadableFields(new Set(['name']));
    for (const field of [
      'name',
      'allow_billable',
      'sale_order_id',
      'sale_line_id',
      'display_sale_order_button',
      'sale_order_state',
    ]) {
      expect(fields.has(field)).toBe(true);
    }
  });
});
