import { describe, expect, test } from 'bun:test';

import {
  computeDisplayCost,
  computeExistingEmployeeIds,
  computeIsCostChanged,
  computeMappingCost,
  computeMappingCurrencyId,
  computeMappingPriceUnit,
  computeMappingSaleLineId,
  getWorkingHoursPerCalendar,
  inverseDisplayCost,
  planProjectPartnerFromMapping,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/
// project_sale_line_employee_map.py _compute_existing_employee_ids :52-59,
// _compute_sale_line_id :61-69, _compute_price_unit :71-77,
// _compute_currency_id :79-83, _compute_cost :85-90,
// _get_working_hours_per_calendar :92-106, _compute_display_cost :109-117,
// _inverse_display_cost :119-127, _compute_is_cost_changed :129-132,
// create :134-141.

describe('computeExistingEmployeeIds (:52-59)', () => {
  test('a single project uses its mappings, several use the entry project', () => {
    expect(
      computeExistingEmployeeIds({
        isSingleProject: true,
        projectEmployeeIds: [1n],
        entryProjectEmployeeIds: [2n],
      }),
    ).toEqual([1n]);
    expect(
      computeExistingEmployeeIds({
        isSingleProject: false,
        projectEmployeeIds: [1n],
        entryProjectEmployeeIds: [2n],
      }),
    ).toEqual([2n]);
  });
});

describe('computeMappingSaleLineId (:61-69)', () => {
  // Odoo case: test_customer_change_in_project (test_project_billing.py):
  // changing the project customer clears the mapping sale line.
  test('a sale line of another partner is cleared', () => {
    expect(
      computeMappingSaleLineId({
        saleLineId: 5n,
        hasPartner: true,
        saleLineOrderPartnerCommercialPartnerId: 1n,
        partnerCommercialPartnerId: 2n,
      }),
    ).toBeNull();
  });

  test('a matching partner or no partner keeps the line', () => {
    const base = { saleLineId: 5n, saleLineOrderPartnerCommercialPartnerId: 1n };
    expect(
      computeMappingSaleLineId({ ...base, hasPartner: true, partnerCommercialPartnerId: 1n }),
    ).toBe(5n);
    expect(
      computeMappingSaleLineId({ ...base, hasPartner: false, partnerCommercialPartnerId: 2n }),
    ).toBe(5n);
  });
});

describe('sale line fields (:71-83)', () => {
  test('the price falls back to zero and the currency follows the line', () => {
    expect(computeMappingPriceUnit(12.5)).toBe(12.5);
    expect(computeMappingPriceUnit(null)).toBe(0);
    expect(computeMappingCurrencyId(3n)).toBe(3n);
    expect(computeMappingCurrencyId(null)).toBeNull();
  });
});

describe('mapping cost (:85-90, :129-132)', () => {
  // Odoo case: test_compute_cost_in_employee_mappings (test_project.py).
  test('the employee cost is used until the mapping overrides it', () => {
    expect(computeMappingCost({ isCostChanged: false, employeeHourlyCost: 45 })).toBe(45);
    expect(computeMappingCost({ isCostChanged: false, employeeHourlyCost: null })).toBe(0);
    expect(computeMappingCost({ isCostChanged: true, employeeHourlyCost: 45 })).toBeNull();
  });

  test('the cost is changed when it differs from the employee one', () => {
    expect(computeIsCostChanged({ hasEmployee: true, cost: 5, employeeHourlyCost: 15 })).toBe(true);
    expect(computeIsCostChanged({ hasEmployee: true, cost: 15, employeeHourlyCost: 15 })).toBe(
      false,
    );
    expect(computeIsCostChanged({ hasEmployee: false, cost: 5, employeeHourlyCost: 15 })).toBe(
      false,
    );
  });
});

describe('working hours per calendar (:92-127)', () => {
  const calendars = [
    { calendarId: 1n, hoursPerDay: 8 },
    { calendarId: 2n, hoursPerDay: 7.5 },
  ];

  test('the read group only applies to the day encoding', () => {
    expect([...getWorkingHoursPerCalendar({ isUomDay: true, calendars })]).toEqual([
      [1n, 8],
      [2n, 7.5],
    ]);
    expect(getWorkingHoursPerCalendar({ isUomDay: false, calendars }).size).toBe(0);
  });

  test('display cost multiplies by the calendar hours and its inverse divides', () => {
    const hoursPerCalendar = getWorkingHoursPerCalendar({ isUomDay: true, calendars });
    expect(computeDisplayCost({ isUomDay: true, cost: 10, calendarId: 1n, hoursPerCalendar })).toBe(
      80,
    );
    expect(computeDisplayCost({ isUomDay: true, cost: 10, calendarId: 3n, hoursPerCalendar })).toBe(
      10,
    );
    expect(
      computeDisplayCost({ isUomDay: false, cost: 10, calendarId: 1n, hoursPerCalendar }),
    ).toBe(10);
    expect(
      inverseDisplayCost({ isUomDay: true, displayCost: 80, calendarId: 1n, hoursPerCalendar }),
    ).toBe(10);
    expect(
      inverseDisplayCost({ isUomDay: false, displayCost: 80, calendarId: 1n, hoursPerCalendar }),
    ).toBe(80);
  });
});

describe('planProjectPartnerFromMapping (create, :134-141)', () => {
  // Odoo case: test_project_form_view (test_project_billing.py): the project
  // partner becomes the order partner of the mapping sale line.
  test('a project without line or partner takes the first mapping partner', () => {
    expect(
      planProjectPartnerFromMapping({
        projectSaleLineId: null,
        projectPartnerId: null,
        firstMappingSaleLineOrderPartnerId: 5n,
      }),
    ).toBe(5n);
    expect(
      planProjectPartnerFromMapping({
        projectSaleLineId: 1n,
        projectPartnerId: null,
        firstMappingSaleLineOrderPartnerId: 5n,
      }),
    ).toBeNull();
    expect(
      planProjectPartnerFromMapping({
        projectSaleLineId: null,
        projectPartnerId: 2n,
        firstMappingSaleLineOrderPartnerId: 5n,
      }),
    ).toBeNull();
  });
});
