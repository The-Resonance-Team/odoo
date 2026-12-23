import { describe, expect, test } from 'bun:test';

import {
  computeRemainingHours,
  computeRemainingHoursAvailable,
  computeSaleLineDisplayName,
  convertQtyCompanyHours,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/sale_order_line.py
// _compute_display_name :16-44, _compute_remaining_hours_available :46-52,
// _compute_remaining_hours :54-65, _convert_qty_company_hours :131-144.
// The invoicing and allocation ports are in sale-order-line-invoicing.test.ts.

const hour = { id: 1n, factor: 1, parentPath: '1/' };
const day = { id: 2n, factor: 8, parentPath: '1/' };
const ton = { id: 3n, factor: 0.001, parentPath: '9/' };
const unit = { id: 4n, factor: 1, parentPath: '5/' };

describe('computeRemainingHoursAvailable (_compute_remaining_hours_available, :46-52)', () => {
  // Odoo case: test_remaining_hours_recomputation (test_sale_service.py).
  test('needs a prepaid service and a time unit', () => {
    expect(
      computeRemainingHoursAvailable({
        servicePolicy: 'ordered_prepaid',
        productUom: hour,
        hourUom: hour,
      }),
    ).toBe(true);
    expect(
      computeRemainingHoursAvailable({
        servicePolicy: 'ordered_prepaid',
        productUom: day,
        hourUom: hour,
      }),
    ).toBe(true);
    expect(
      computeRemainingHoursAvailable({
        servicePolicy: 'ordered_prepaid',
        productUom: ton,
        hourUom: hour,
      }),
    ).toBe(false);
    expect(
      computeRemainingHoursAvailable({
        servicePolicy: 'delivered_timesheet',
        productUom: hour,
        hourUom: hour,
      }),
    ).toBe(false);
    expect(
      computeRemainingHoursAvailable({
        servicePolicy: 'ordered_prepaid',
        productUom: null,
        hourUom: hour,
      }),
    ).toBe(false);
  });
});

describe('computeRemainingHours (_compute_remaining_hours, :54-65)', () => {
  // Odoo case: test_remaining_hours_prepaid_services: ordered - delivered,
  // converted to hours.
  test('the unconsumed quantity is converted to hours without rounding', () => {
    expect(
      computeRemainingHours({
        remainingHoursAvailable: true,
        productUomQty: 10,
        qtyDelivered: 4,
        productUom: hour,
        hourUom: hour,
      }),
    ).toBe(6);
    expect(
      computeRemainingHours({
        remainingHoursAvailable: true,
        productUomQty: 2,
        qtyDelivered: 0.5,
        productUom: day,
        hourUom: hour,
      }),
    ).toBe(12);
    expect(
      computeRemainingHours({
        remainingHoursAvailable: false,
        productUomQty: 10,
        qtyDelivered: 4,
        productUom: hour,
        hourUom: hour,
      }),
    ).toBe(0);
  });
});

describe('computeSaleLineDisplayName (_compute_display_name, :16-44)', () => {
  const base = {
    displayName: 'Task',
    remainingHoursAvailable: true,
    anyRemainingHoursAvailable: true,
    withRemainingHoursContext: true,
    skipRemainingHoursContext: false,
    formattedDisplayNameContext: false,
    encodingUom: 'hour' as const,
    remainingHours: 1.5,
  };

  // Odoo case: test_prepaid_pack_remaining_hours_rounding expects '-2h' in
  // the display name.
  test('hours are appended with the portal format', () => {
    expect(computeSaleLineDisplayName(base)).toBe('Task (1h 30m)');
    expect(computeSaleLineDisplayName({ ...base, remainingHours: -2 })).toBe('Task (-2h)');
    expect(computeSaleLineDisplayName({ ...base, formattedDisplayNameContext: true })).toBe(
      'Task -- (1h 30m)--',
    );
  });

  test('days are converted from the project time unit', () => {
    expect(
      computeSaleLineDisplayName({
        ...base,
        encodingUom: 'day',
        remainingHours: 8,
        projectTimeUom: hour,
        encodingUomRef: day,
      }),
    ).toBe('Task (1.00 days remaining)');
  });

  test('without the context or an available line the name is unchanged', () => {
    expect(computeSaleLineDisplayName({ ...base, withRemainingHoursContext: false })).toBe('Task');
    expect(computeSaleLineDisplayName({ ...base, skipRemainingHoursContext: true })).toBe('Task');
    expect(computeSaleLineDisplayName({ ...base, anyRemainingHoursAvailable: false })).toBe('Task');
    expect(computeSaleLineDisplayName({ ...base, remainingHoursAvailable: false })).toBe('Task');
    expect(computeSaleLineDisplayName({ ...base, encodingUom: 'other' })).toBe('Task');
  });
});

describe('convertQtyCompanyHours (_convert_qty_company_hours, :131-144)', () => {
  // Odoo case: test_several_uom_sol_to_planned_hours (test_sale_service.py).
  test('converts a time unit to the company time unit', () => {
    expect(
      convertQtyCompanyHours({
        productUomQty: 8,
        productUom: hour,
        companyTimeUom: day,
        hourUom: hour,
        unitUom: unit,
        digits: 2,
      }),
    ).toBe(1);
    expect(
      convertQtyCompanyHours({
        productUomQty: 2,
        productUom: unit,
        companyTimeUom: day,
        hourUom: hour,
        unitUom: unit,
        digits: 2,
      }),
    ).toBe(0.25);
  });

  test('a same unit keeps the quantity and an unrelated unit allocates nothing', () => {
    expect(
      convertQtyCompanyHours({
        productUomQty: 8,
        productUom: day,
        companyTimeUom: day,
        hourUom: hour,
        unitUom: unit,
        digits: 2,
      }),
    ).toBe(8);
    expect(
      convertQtyCompanyHours({
        productUomQty: 2,
        productUom: ton,
        companyTimeUom: day,
        hourUom: hour,
        unitUom: unit,
        digits: 2,
      }),
    ).toBe(0);
  });
});
