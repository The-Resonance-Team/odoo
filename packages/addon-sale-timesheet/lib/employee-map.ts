// Pure ports of the sale_timesheet project sale line / employee mapping.
// Source: odoo-old/addons/sale_timesheet/models/project_sale_line_employee_map.py
// (pinned 67611077d3ee)
//   _compute_existing_employee_ids :52-59
//   _compute_sale_line_id         :61-69
//   _compute_price_unit           :71-77
//   _compute_currency_id          :79-83
//   _compute_cost                 :85-90
//   _get_working_hours_per_calendar :92-106
//   _compute_display_cost         :109-117
//   _inverse_display_cost         :119-127
//   _compute_is_cost_changed      :129-132
//   create                        :134-141
// The ORM, read groups and writes stay with the caller.

export const EMPLOYEE_MAPPING_UNIQUENESS_ERROR =
  'An employee cannot be selected more than once in the mapping. Please remove duplicate(s) and try again.';

/** `_compute_existing_employee_ids` (:52-59): the employees already mapped on the project. */
export function computeExistingEmployeeIds(values: {
  readonly isSingleProject: boolean;
  readonly projectEmployeeIds: readonly bigint[];
  readonly entryProjectEmployeeIds: readonly bigint[];
}): readonly bigint[] {
  return values.isSingleProject ? values.projectEmployeeIds : values.entryProjectEmployeeIds;
}

/**
 * `_compute_sale_line_id` (:61-69): a mapping sale line from another
 * commercial partner is cleared when the project partner changes.
 */
export function computeMappingSaleLineId(values: {
  readonly saleLineId: bigint | null;
  readonly hasPartner: boolean;
  readonly saleLineOrderPartnerCommercialPartnerId: bigint | null;
  readonly partnerCommercialPartnerId: bigint | null;
}): bigint | null {
  if (
    values.saleLineId !== null &&
    values.hasPartner &&
    values.saleLineOrderPartnerCommercialPartnerId !== values.partnerCommercialPartnerId
  ) {
    return null;
  }
  return values.saleLineId;
}

/** `_compute_price_unit` (:71-77): the sale line price, or 0. */
export function computeMappingPriceUnit(saleLinePriceUnit: number | null): number {
  return saleLinePriceUnit ?? 0;
}

/** `_compute_currency_id` (:79-83): the sale line currency. */
export function computeMappingCurrencyId(saleLineCurrencyId: bigint | null): bigint | null {
  return saleLineCurrencyId;
}

/** `_compute_cost` (:85-90): the employee cost unless the mapping overrides it. */
export function computeMappingCost(values: {
  readonly isCostChanged: boolean;
  readonly employeeHourlyCost: number | null;
}): number | null {
  if (values.isCostChanged) return null;
  return values.employeeHourlyCost || 0.0;
}

export interface CalendarHoursRef {
  readonly calendarId: bigint;
  readonly hoursPerDay: number;
}

/**
 * `_get_working_hours_per_calendar` (:92-106): hours per calendar only when
 * timesheets are encoded in days; the read group is the caller's.
 */
export function getWorkingHoursPerCalendar(values: {
  readonly isUomDay: boolean;
  readonly calendars: readonly CalendarHoursRef[];
}): ReadonlyMap<bigint, number> {
  const hours = new Map<bigint, number>();
  if (!values.isUomDay) return hours;
  for (const calendar of values.calendars) {
    hours.set(calendar.calendarId, calendar.hoursPerDay);
  }
  return hours;
}

/** `_compute_display_cost` (:109-117): the cost per day when encoded in days. */
export function computeDisplayCost(values: {
  readonly isUomDay: boolean;
  readonly cost: number;
  readonly calendarId: bigint | null;
  readonly hoursPerCalendar: ReadonlyMap<bigint, number>;
}): number {
  if (!values.isUomDay) return values.cost;
  const hours =
    values.calendarId === null ? 1 : (values.hoursPerCalendar.get(values.calendarId) ?? 1);
  return values.cost * hours;
}

/** `_inverse_display_cost` (:119-127): back to an hourly cost. */
export function inverseDisplayCost(values: {
  readonly isUomDay: boolean;
  readonly displayCost: number;
  readonly calendarId: bigint | null;
  readonly hoursPerCalendar: ReadonlyMap<bigint, number>;
}): number {
  if (!values.isUomDay) return values.displayCost;
  const hours =
    values.calendarId === null ? 1 : (values.hoursPerCalendar.get(values.calendarId) ?? 1);
  return values.displayCost / hours;
}

/** `_compute_is_cost_changed` (:129-132): the mapping cost differs from the employee one. */
export function computeIsCostChanged(values: {
  readonly hasEmployee: boolean;
  readonly cost: number;
  readonly employeeHourlyCost: number;
}): boolean {
  return values.hasEmployee && values.cost !== values.employeeHourlyCost;
}

/**
 * `create` (:134-141): a project without sale line and partner takes the order
 * partner of its first mapping sale line.
 */
export function planProjectPartnerFromMapping(values: {
  readonly projectSaleLineId: bigint | null;
  readonly projectPartnerId: bigint | null;
  readonly firstMappingSaleLineOrderPartnerId: bigint | null;
}): bigint | null {
  if (
    values.projectSaleLineId === null &&
    values.projectPartnerId === null &&
    values.firstMappingSaleLineOrderPartnerId !== null
  ) {
    return values.firstMappingSaleLineOrderPartnerId;
  }
  return null;
}
