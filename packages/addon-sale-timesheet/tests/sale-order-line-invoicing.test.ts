import { describe, expect, test } from 'bun:test';

import {
  aggregateDeliveredQuantities,
  computeInvoicingTimesheetEnabled,
  computeProjectAllocatedHours,
  getProductServicePolicy,
  getTimesheetQtyToInvoiceDomain,
  isLineReinvoicable,
  planQtyToInvoice,
  shouldRecomputeTimesheetQtyToInvoice,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/sale_order_line.py
// _timesheet_create_project :146-191, _recompute_qty_to_invoice :199-245,
// _get_product_service_policy :247-249, _is_line_reinvoicable :251-260.

const hour = { id: 1n, factor: 1, parentPath: '1/' };
const day = { id: 2n, factor: 8, parentPath: '1/' };
const ton = { id: 3n, factor: 0.001, parentPath: '9/' };
const unit = { id: 4n, factor: 1, parentPath: '5/' };

describe('computeProjectAllocatedHours (_timesheet_create_project, :146-191)', () => {
  const line = (
    values: Partial<Parameters<typeof computeProjectAllocatedHours>[0]['orderLines'][number]>,
  ) => ({
    isService: true,
    serviceTracking: 'task_in_project',
    projectTemplateId: 1n,
    productUom: hour,
    productUomQty: 1,
    ...values,
  });

  // Odoo case: test_allocated_hours_copy: the template hours win.
  test('the template allocated hours win', () => {
    expect(
      computeProjectAllocatedHours({
        templateAllocatedHours: 65,
        projectTemplateId: 1n,
        projectUom: hour,
        hourUom: hour,
        unitUom: unit,
        orderLines: [line({ productUomQty: 10 })],
      }),
    ).toEqual({ allocatedHours: 65, allowTimesheets: true, fromTemplate: true });
  });

  // Odoo case: test_different_uom_to_hours_on_sale_order_confirmation:
  // 2 days + 8 hours = 24 hours.
  test('sums the matching order lines in the project time unit', () => {
    expect(
      computeProjectAllocatedHours({
        templateAllocatedHours: 0,
        projectTemplateId: 1n,
        projectUom: hour,
        hourUom: hour,
        unitUom: unit,
        orderLines: [
          line({ productUom: day, productUomQty: 2 }),
          line({ productUom: hour, productUomQty: 8 }),
          line({ productUom: ton, productUomQty: 2 }),
          line({ projectTemplateId: 2n, productUomQty: 5 }),
          line({ isService: false, productUomQty: 5 }),
        ],
      }),
    ).toEqual({ allocatedHours: 24, allowTimesheets: true, fromTemplate: false });
  });

  // Odoo case: test_non_working_time_uom_to_hours_on_sale_order_confirmation.
  test('a unit unrelated to time allocates nothing', () => {
    expect(
      computeProjectAllocatedHours({
        templateAllocatedHours: 0,
        projectTemplateId: 1n,
        projectUom: hour,
        hourUom: hour,
        unitUom: unit,
        orderLines: [line({ productUom: ton, productUomQty: 2 })],
      }).allocatedHours,
    ).toBe(0);
  });
});

describe('getTimesheetQtyToInvoiceDomain (_recompute_qty_to_invoice, :213-226)', () => {
  test('unbilled timesheets, or credited ones, within a period', () => {
    expect(
      getTimesheetQtyToInvoiceDomain({
        baseDomain: [['project_id', '!=', false]],
        startDate: '2026-01-01',
        endDate: '2026-01-31',
        refundAccountMoveIds: [7n],
      }),
    ).toEqual([
      '&',
      '&',
      '&',
      ['project_id', '!=', false],
      '|',
      '|',
      ['reinvoice_move_id', '=', false],
      '&',
      ['reinvoice_move_id.state', '=', 'cancel'],
      ['reinvoice_move_id.payment_state', '!=', 'invoicing_legacy'],
      '&',
      ['reinvoice_move_id.state', '=', 'posted'],
      ['reinvoice_move_id', 'in', [7n]],
      ['date', '>=', '2026-01-01'],
      ['date', '<=', '2026-01-31'],
    ]);
  });
});

describe('planQtyToInvoice (:227-245)', () => {
  // Odoo cases: test_partial_refund_timesheet_qty_to_invoice and
  // test_period_invoice_of_an_over_invoiced_line.
  test('a credit note clamps to the not invoiced quantity', () => {
    expect(
      planQtyToInvoice({
        hasCreditNote: true,
        mappedQty: 20,
        qtyDelivered: 20,
        qtyInvoiced: 11,
        hasPeriod: false,
      }),
    ).toEqual({ shouldWrite: true, qtyToInvoice: 9 });
    expect(
      planQtyToInvoice({
        hasCreditNote: true,
        mappedQty: 20,
        qtyDelivered: 8,
        qtyInvoiced: 10,
        hasPeriod: false,
      }),
    ).toEqual({ shouldWrite: false, qtyToInvoice: 0 });
  });

  test('without a credit note the mapped quantity is billed as is', () => {
    expect(
      planQtyToInvoice({
        hasCreditNote: false,
        mappedQty: 5,
        qtyDelivered: 1,
        qtyInvoiced: 0,
        hasPeriod: false,
      }),
    ).toEqual({ shouldWrite: true, qtyToInvoice: 5 });
  });

  test('a zero quantity is written only for a period', () => {
    expect(
      planQtyToInvoice({
        hasCreditNote: false,
        mappedQty: 0,
        qtyDelivered: 0,
        qtyInvoiced: 0,
        hasPeriod: false,
      }),
    ).toEqual({ shouldWrite: false, qtyToInvoice: 0 });
    expect(
      planQtyToInvoice({
        hasCreditNote: false,
        mappedQty: 0,
        qtyDelivered: 0,
        qtyInvoiced: 0,
        hasPeriod: true,
      }),
    ).toEqual({ shouldWrite: true, qtyToInvoice: 0 });
  });
});

describe('service policy and reinvoicing (:247-260)', () => {
  test('delivered_timesheet joins the policies', () => {
    expect(getProductServicePolicy(['ordered_prepaid'])).toEqual([
      'ordered_prepaid',
      'delivered_timesheet',
    ]);
  });

  // Odoo case: test_reinvoice: a timesheet service skips the expense check.
  test('a timesheet service reinvoices when delivered and not an expense', () => {
    expect(
      isLineReinvoicable({
        serviceType: 'timesheet',
        isExpense: false,
        invoicePolicy: 'delivery',
        baseReinvoicable: false,
      }),
    ).toBe(true);
    expect(
      isLineReinvoicable({
        serviceType: 'timesheet',
        isExpense: true,
        invoicePolicy: 'delivery',
        baseReinvoicable: true,
      }),
    ).toBe(false);
    expect(
      isLineReinvoicable({
        serviceType: 'manual',
        isExpense: false,
        invoicePolicy: 'delivery',
        baseReinvoicable: true,
      }),
    ).toBe(true);
  });
});

describe('aggregateDeliveredQuantities', () => {
  // Odoo case: test_analytic_lines_and_timesheets_aggregates_delivered_qty
  // (test_analytic_to_sale_timesheet.py): timesheet + upsell quantities sum.
  test('the mapping adds to the base quantities', () => {
    const result = aggregateDeliveredQuantities({
      base: new Map([[1n, 10]]),
      mapping: new Map([
        [1n, 5],
        [2n, 5],
      ]),
    });
    expect(result.get(1n)).toBe(15);
    expect(result.get(2n)).toBe(5);
  });
});

describe('invoice wizard (:20-52)', () => {
  // Odoo case: test_timesheet_invoice (test_sale_timesheet.py): the period
  // fields are enabled by a delivered timesheet line to invoice.
  test('a delivered timesheet line to invoice enables the period', () => {
    expect(
      computeInvoicingTimesheetEnabled([
        { invoiceStatus: 'to invoice', isDeliveredTimesheet: true },
      ]),
    ).toBe(true);
    expect(
      computeInvoicingTimesheetEnabled([
        { invoiceStatus: 'invoiced', isDeliveredTimesheet: true },
        { invoiceStatus: 'to invoice', isDeliveredTimesheet: false },
      ]),
    ).toBe(false);
    expect(computeInvoicingTimesheetEnabled([])).toBe(false);
  });

  test('only a delivered invoice recomputes the period quantities', () => {
    expect(
      shouldRecomputeTimesheetQtyToInvoice({
        advancePaymentMethod: 'delivered',
        invoicingTimesheetEnabled: true,
      }),
    ).toBe(true);
    expect(
      shouldRecomputeTimesheetQtyToInvoice({
        advancePaymentMethod: 'fixed',
        invoicingTimesheetEnabled: true,
      }),
    ).toBe(false);
    expect(
      shouldRecomputeTimesheetQtyToInvoice({
        advancePaymentMethod: 'delivered',
        invoicingTimesheetEnabled: false,
      }),
    ).toBe(false);
  });
});
