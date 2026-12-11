// Pure computes and checks of hr.time.rule.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:274-427
// (pinned 67611077d3ee):
//   _check_employee_domain             :279-292
//   _compute_condition_label          :294-311
//   _compute_country_id               :313-318
//   _compute_country_work_entry_type_ids :320-343
//   _compute_amount_rate              :345-348
//   _compute_calendar_source          :350-357
//   _compute_quantity_period          :359-368
//   _compute_expected_hours           :370-373
//   _get_applicable_employees         :375-404
//   _weekday_flags                    :406-411
//   _get_schedule_calendar            :413-427

import type { EmployeeRef, TimeRule, WorkEntryTypeRef } from './rule-types';
import { parsePythonLiteral } from './python-literal';

export interface ConditionLabelValues {
  readonly thresholdOperator: TimeRule['thresholdOperator'];
  readonly workingHoursMode: TimeRule['workingHoursMode'];
  readonly expectedHours: number;
  readonly timingStart: number;
  readonly timingStop: number;
}

/** Python's '%g' formatting, used by _compute_condition_label (:307). */
export function pythonG(value: number, precision = 6): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Number.POSITIVE_INFINITY) return 'inf';
  if (value === Number.NEGATIVE_INFINITY) return '-inf';
  if (value === 0) return '0';
  // C's %g rounds to the precision first: 999999.5 rounds up to 1e+06.
  const rounded = Number(value.toPrecision(precision));
  const exponent = Math.floor(Math.log10(Math.abs(rounded)));
  if (exponent < -4 || exponent >= precision) {
    const [mantissa, exponentText] = rounded.toExponential(precision - 1).split('e');
    const trimmed = mantissa.includes('.')
      ? mantissa.replace(/0+$/, '').replace(/\.$/, '')
      : mantissa;
    const sign = Number(exponentText) < 0 ? '-' : '+';
    const magnitude = String(Math.abs(Number(exponentText))).padStart(2, '0');
    return `${trimmed}e${sign}${magnitude}`;
  }
  const digits = Math.max(0, precision - 1 - exponent);
  const fixed = rounded.toFixed(digits);
  // %g strips trailing zeros only from a fractional part: 100000 stays.
  return fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed;
}

/** Python's round: half to even. */
function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

function formatHour(hours: number): string {
  const totalMinutes = roundHalfEven(hours * 60);
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** _compute_condition_label (:294-311). Translation is the caller's. */
export function computeConditionLabel(values: ConditionLabelValues): string {
  const operator = values.thresholdOperator === 'exceed' ? '>' : '<';
  const mode = values.workingHoursMode;
  let label: string;
  if (mode === 'schedule_day' || mode === 'schedule_week') {
    const period = mode === 'schedule_day' ? 'day' : 'week';
    label = `${operator} schedule/${period}`;
  } else {
    const period = mode === 'day' ? 'day' : 'week';
    label = `${operator} ${pythonG(values.expectedHours)}h/${period}`;
  }
  if (values.timingStart !== 0 || values.timingStop !== 24) {
    label += ` ${formatHour(values.timingStart)}-${formatHour(values.timingStop)}`;
  }
  return label;
}

export interface CountryIdValues {
  readonly companyId: number | null;
  readonly companyCountryId: number | null;
  readonly currentCountryId: number | null;
}

/** _compute_country_id (:313-318): a company sets its country. */
export function computeCountryId(values: CountryIdValues): number | null {
  return values.companyId != null ? values.companyCountryId : values.currentCountryId;
}

export interface CountryWorkEntryTypeValues {
  readonly ruleCountryId: number | null;
  readonly companyCountryId: number | null;
  readonly currentCompanyCountryId: number | null;
  readonly workEntryTypes: readonly WorkEntryTypeRef[];
}

/**
 * _compute_country_work_entry_type_ids (:320-343): the country's localized
 * types when that country has any, else the generic (country-less) types.
 * The ORM searches and grouped read are replaced by the rows.
 */
export function computeCountryWorkEntryTypeIds(values: CountryWorkEntryTypeValues): number[] {
  const countryId =
    values.ruleCountryId ?? values.companyCountryId ?? values.currentCompanyCountryId;
  const byCountry = new Map<number, number[]>();
  const generic: number[] = [];
  for (const type of values.workEntryTypes) {
    if (type.countryId == null) {
      generic.push(type.id);
      continue;
    }
    const ids = byCountry.get(type.countryId);
    if (ids) ids.push(type.id);
    else byCountry.set(type.countryId, [type.id]);
  }
  if (countryId != null && byCountry.has(countryId)) {
    return byCountry.get(countryId) as number[];
  }
  return generic;
}

/** _compute_amount_rate (:345-348): the output type's rate, else 1. */
export function computeAmountRate(workEntryType: WorkEntryTypeRef | null): number {
  return workEntryType ? (workEntryType.amountRate ?? 1) : 1;
}

export interface CalendarSourceValues {
  readonly workingHoursMode: TimeRule['workingHoursMode'];
  readonly calendarSource?: TimeRule['calendarSource'];
}

/** _compute_calendar_source (:350-357). */
export function computeCalendarSource(values: CalendarSourceValues): TimeRule['calendarSource'] {
  const mode = values.workingHoursMode;
  if (mode === 'schedule_day' || mode === 'schedule_week') {
    return values.calendarSource || 'employee';
  }
  return null;
}

/** _compute_quantity_period (:359-368). */
export function computeQuantityPeriod(
  workingHoursMode: TimeRule['workingHoursMode'],
): 'day' | 'week' | null {
  switch (workingHoursMode) {
    case 'schedule_day':
    case 'day':
      return 'day';
    case 'schedule_week':
    case 'week':
      return 'week';
    default:
      return null;
  }
}

/** _compute_expected_hours (:370-373): schedule modes ignore a manual value. */
export function computeExpectedHours(
  workingHoursMode: TimeRule['workingHoursMode'],
  expectedHours: number,
): number {
  return workingHoursMode === 'schedule_day' || workingHoursMode === 'schedule_week'
    ? 0
    : expectedHours;
}

/** _check_employee_domain (:279-292): null when the domain is a literal. */
export function checkEmployeeDomain(values: {
  readonly name?: string;
  readonly employeeDomain: string | null | undefined;
}): string | null {
  const domain = values.employeeDomain;
  if (!domain || domain === '[]') return null;
  try {
    parsePythonLiteral(domain);
    return null;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return `Rule '${values.name ?? ''}': invalid employee domain ${domain} — ${message}`;
  }
}

/** _weekday_flags (:406-411): Monday first. */
export function weekdayFlags(rule: TimeRule): boolean[] {
  return [
    rule.applyMonday,
    rule.applyTuesday,
    rule.applyWednesday,
    rule.applyThursday,
    rule.applyFriday,
    rule.applySaturday,
    rule.applySunday,
  ];
}

export interface ScheduleCalendarValues {
  readonly calendarSource?: TimeRule['calendarSource'];
  readonly resourceCalendarId: number | null;
  readonly companyCalendarId: number | null;
  readonly currentCompanyCalendarId: number | null;
}

/**
 * _get_schedule_calendar (:413-427): the reference calendar, first of rule,
 * company, current company; no calendar unless calendar_source is reference.
 */
export function getScheduleCalendar(values: ScheduleCalendarValues): number | null {
  if (values.calendarSource !== 'reference') return null;
  return values.resourceCalendarId ?? values.companyCalendarId ?? values.currentCompanyCalendarId;
}

export interface ApplicableEmployeesInput {
  readonly rule: Pick<TimeRule, 'name' | 'companyId' | 'countryId' | 'employeeDomain'>;
  readonly employees: readonly EmployeeRef[];
  /**
   * Odoo's `employees.sudo().filtered_domain(domain)`. Without it a non-empty
   * domain is returned for the caller to apply (documented gap).
   */
  readonly matchesDomain?: (employee: EmployeeRef, domain: unknown) => boolean;
}

export interface ApplicableEmployeesResult {
  readonly employees: EmployeeRef[];
  readonly domain: unknown | null;
  readonly error: string | null;
}

/**
 * _get_applicable_employees (:375-404): filter by company, else country,
 * then by the employee domain.
 */
export function getApplicableEmployees(input: ApplicableEmployeesInput): ApplicableEmployeesResult {
  const { rule } = input;
  let employees = [...input.employees];
  if (rule.companyId != null) {
    employees = employees.filter((employee) => employee.companyId === rule.companyId);
  } else if (rule.countryId != null) {
    employees = employees.filter((employee) => employee.companyCountryId === rule.countryId);
  }
  if (employees.length === 0) {
    return { employees, domain: null, error: null };
  }
  const domainText = rule.employeeDomain;
  if (!domainText || domainText === '[]') {
    return { employees, domain: null, error: null };
  }
  let domain: unknown;
  try {
    domain = parsePythonLiteral(domainText);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      employees,
      domain: null,
      error: `Rule '${rule.name ?? ''}': invalid employee domain ${domainText} — ${message}`,
    };
  }
  if (input.matchesDomain) {
    employees = employees.filter((employee) => input.matchesDomain?.(employee, domain));
  }
  return { employees, domain, error: null };
}
