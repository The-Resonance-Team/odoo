// Pure ports of Odoo 20 hr.leave.allocation duration behavior.
// Recordsets, ORM context and the employee calendar lookup stay in the caller:
// hours per day is an input.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py
//   _get_employee_hours_per_day      :186-198 (hours per day is an input here)
//   _get_title                      :200-214
//   _compute_description            :224-226
//   _compute_description_validity   :230-254
//   _compute_number_of_days_display :279-281
//   _compute_number_of_hours        :284-288
//   _compute_duration_display       :291-297
//   _inverse_number_of_days_display :356-358
//   _inverse_number_of_hours        :361-364
//   _get_request_unit               :407-418
//   _convert_to_type_request_unit   :455-465
//   _convert_from_type_request_unit :467-477
//   _convert_duration               :479-497

import type { CalendarDate } from './date-utils';
import { floatRound, formatG, formatPythonFloat } from './format';

/** Odoo's duration units: the allocation unit and the leave request units. */
export type DurationUnit = 'hour' | 'half_day' | 'day';

export type RequestUnit = 'day' | 'hour';

/**
 * _get_request_unit: the accrual plan's added value type when there is one,
 * else the time type unit of measure (default 'day').
 */
export function getRequestUnit(values: {
  readonly accrualPlanAddedValueType?: RequestUnit | null;
  readonly workEntryTypeUnitOfMeasure?: RequestUnit | null;
}): RequestUnit {
  if (values.accrualPlanAddedValueType) return values.accrualPlanAddedValueType;
  return values.workEntryTypeUnitOfMeasure || 'day';
}

/**
 * _compute_number_of_hours: number_of_days times the employee hours per day.
 * Odoo skips the compute without an employee, leaving the default 0; the
 * caller passes hoursPerDay null for that case.
 */
export function computeNumberOfHours(values: {
  readonly numberOfDays: number;
  readonly hoursPerDay: number | null;
}): number {
  if (values.hoursPerDay === null) return 0;
  return values.numberOfDays * values.hoursPerDay;
}

/**
 * _inverse_number_of_hours: number_of_days from number_of_hours. Odoo only
 * runs it for allocations with an employee; a zero-hour schedule yields 0.
 */
export function inverseNumberOfHours(values: {
  readonly numberOfHours: number;
  readonly hoursPerDay: number | null;
}): number {
  if (!values.hoursPerDay) return 0;
  return values.numberOfHours / values.hoursPerDay;
}

/** _compute_number_of_days_display and _inverse_number_of_days_display: the same value. */
export function inverseNumberOfDaysDisplay(values: {
  readonly numberOfDaysDisplay: number;
}): number {
  return values.numberOfDaysDisplay;
}

/**
 * _convert_duration: convert between days and hours with the employee hours
 * per day; a zero-hour schedule converts hours to days as 0.
 */
export function convertDuration(values: {
  readonly duration: number;
  readonly srcUnit: DurationUnit;
  readonly dstUnit: DurationUnit;
  readonly hoursPerDay: number;
}): number {
  const { duration, srcUnit, dstUnit, hoursPerDay } = values;
  if (dstUnit === 'hour' && (srcUnit === 'day' || srcUnit === 'half_day')) {
    return duration * hoursPerDay;
  }
  if ((dstUnit === 'day' || dstUnit === 'half_day') && srcUnit === 'hour') {
    return hoursPerDay ? duration / hoursPerDay : 0;
  }
  return duration;
}

/** _convert_to_type_request_unit: convert into the allocation's unit. */
export function convertToTypeRequestUnit(values: {
  readonly duration: number;
  readonly durationUnit: DurationUnit;
  readonly typeRequestUnit: DurationUnit;
  readonly hoursPerDay: number;
}): number {
  return convertDuration({
    duration: values.duration,
    srcUnit: values.durationUnit,
    dstUnit: values.typeRequestUnit,
    hoursPerDay: values.hoursPerDay,
  });
}

/** _convert_from_type_request_unit: convert out of the allocation's unit. */
export function convertFromTypeRequestUnit(values: {
  readonly duration: number;
  readonly durationUnit: DurationUnit;
  readonly typeRequestUnit: DurationUnit;
  readonly hoursPerDay: number;
}): number {
  return convertDuration({
    duration: values.duration,
    srcUnit: values.typeRequestUnit,
    dstUnit: values.durationUnit,
    hoursPerDay: values.hoursPerDay,
  });
}

/**
 * _compute_duration_display: '%g %s' of the rounded hours or days display,
 * with the unit.
 */
export function computeDurationDisplay(values: {
  readonly numberOfHours: number;
  readonly numberOfDaysDisplay: number;
  readonly typeRequestUnit: DurationUnit;
}): string {
  const isHour = values.typeRequestUnit === 'hour';
  const amount = isHour
    ? floatRound(values.numberOfHours, 2)
    : floatRound(values.numberOfDaysDisplay, 2);
  return `${formatG(amount)} ${isHour ? 'hours' : 'days'}`;
}

export interface TitleValues {
  readonly workEntryTypeName?: string | null;
  readonly typeRequestUnit: DurationUnit;
  readonly numberOfDays: number;
  /** The employee hours per day at date_from; only read in hours. */
  readonly hoursPerDay?: number | null;
}

/**
 * _get_title: the allocation description, 'Allocation Request' without a time
 * type, else the type name and the duration in the allocation unit.
 */
export function getTitle(values: TitleValues): string {
  if (!values.workEntryTypeName) return 'Allocation Request';
  if (values.typeRequestUnit === 'hour') {
    const duration = floatRound(values.numberOfDays * (values.hoursPerDay ?? 0), 2);
    return `${values.workEntryTypeName} (${formatPythonFloat(duration)} hour(s))`;
  }
  return `${values.workEntryTypeName} (${formatPythonFloat(floatRound(values.numberOfDays, 2))} day(s))`;
}

/** _compute_description: a custom name is kept, else the title is assigned. */
export function computeDescription(values: {
  readonly isNameCustom: boolean;
  readonly name: string;
  readonly title: string;
}): string {
  return values.isNameCustom ? values.name : values.title;
}

export interface DescriptionValidityValues {
  readonly name: string;
  readonly dateFrom: CalendarDate;
  readonly dateTo?: CalendarDate | null;
}

/**
 * _compute_description_validity: the name with its validity period, 'No
 * Limit' without an end date. Odoo formats the dates with the user locale
 * (format_date); the caller passes that formatter, the default is ISO.
 */
export function computeDescriptionValidity(
  values: DescriptionValidityValues,
  options: { readonly formatDate?: (value: CalendarDate) => string } = {},
): string {
  const formatDate = options.formatDate ?? ((value: CalendarDate) => value);
  if (values.dateTo) {
    return `${values.name} (from ${formatDate(values.dateFrom)} to ${formatDate(values.dateTo)})`;
  }
  return `${values.name} (from ${formatDate(values.dateFrom)} to No Limit)`;
}
