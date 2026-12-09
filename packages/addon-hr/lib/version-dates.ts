// Pure ports of Odoo 20 hr.version date computes and constraints.
// Recordsets, ORM context, search and SQL stay in the caller: these functions
// only decide values or return the message Odoo would raise.
// Source: odoo-old/addons/hr/models/hr_version.py
//   _check_dates            :256-294
//   check_contract_finished :296-302
//   _compute_is_current     :517-520
//   _compute_is_past        :523-526
//   _compute_is_future      :529-532
//   _is_in_contract         :538-555
//   _is_overlapping_period  :573-589
//   _compute_dates          :760-793

import {
  addDays,
  type CalendarDate,
  compareCalendarDates,
  DATE_MAX,
  maxCalendarDate,
  minCalendarDate,
} from './calendar-date';

// ---------------------------------------------------------------------------
// _compute_dates (hr_version.py:760-793)
// ---------------------------------------------------------------------------

export interface VersionDatesInput {
  /** `version.date_version`; required in Odoo. */
  readonly dateVersion: CalendarDate;
  readonly contractDateStart?: CalendarDate | null;
  readonly contractDateEnd?: CalendarDate | null;
  /**
   * The employee's active `date_version` values, as `search_fetch` returns
   * them ordered by `date_version`. Archived versions are excluded by Odoo's
   * `active = True` domain filter.
   */
  readonly employeeVersionDates: readonly CalendarDate[];
}

export interface VersionDates {
  /** `date_start`: max(date_version, contract_date_start), or date_version without contract. */
  readonly dateStart: CalendarDate;
  /** `date_end`: inclusive, capped by the contract end; null when open-ended. */
  readonly dateEnd: CalendarDate | null;
}

/**
 * _compute_dates: the inclusive period during which the version is in effect.
 * `date_end` is the day before the employee's next active version, capped by
 * `contract_date_end`; without a next version it is `contract_date_end`.
 */
export function computeVersionDates(input: VersionDatesInput): VersionDates {
  const dateStart = input.contractDateStart
    ? maxCalendarDate(input.dateVersion, input.contractDateStart)
    : input.dateVersion;

  const nextDateVersion = input.employeeVersionDates
    .toSorted(compareCalendarDates)
    .find((candidate) => compareCalendarDates(candidate, input.dateVersion) > 0);
  const dateVersionEnd = nextDateVersion ? addDays(nextDateVersion, -1) : null;

  let dateEnd: CalendarDate | null;
  if (dateVersionEnd && input.contractDateEnd) {
    dateEnd = minCalendarDate(dateVersionEnd, input.contractDateEnd);
  } else if (dateVersionEnd) {
    dateEnd = dateVersionEnd;
  } else {
    dateEnd = input.contractDateEnd ?? null;
  }
  return { dateStart, dateEnd };
}

// ---------------------------------------------------------------------------
// _compute_is_current / _compute_is_past / _compute_is_future
// (hr_version.py:517-532)
// ---------------------------------------------------------------------------

export interface VersionPeriodStateInput {
  readonly dateStart: CalendarDate;
  readonly dateEnd: CalendarDate | null;
  /** `fields.Date.context_today(self)`; the caller resolves the user's timezone. */
  readonly today: CalendarDate;
}

export interface VersionPeriodState {
  /** _compute_is_current: start <= today and (no end or end >= today). */
  readonly isCurrent: boolean;
  /** _compute_is_past: an end date strictly before today. */
  readonly isPast: boolean;
  /** _compute_is_future: a start date strictly after today. */
  readonly isFuture: boolean;
}

export function computeVersionPeriodState(input: VersionPeriodStateInput): VersionPeriodState {
  const isCurrent =
    compareCalendarDates(input.dateStart, input.today) <= 0 &&
    (input.dateEnd === null || compareCalendarDates(input.dateEnd, input.today) >= 0);
  const isPast = input.dateEnd !== null && compareCalendarDates(input.dateEnd, input.today) < 0;
  const isFuture = compareCalendarDates(input.dateStart, input.today) > 0;
  return { isCurrent, isPast, isFuture };
}

// ---------------------------------------------------------------------------
// _is_in_contract (hr_version.py:538-555)
// ---------------------------------------------------------------------------

export interface InContractInput {
  readonly contractDateStart: CalendarDate | null;
  /** `version.date_start`. */
  readonly dateStart: CalendarDate;
  /** `version.date_end`. */
  readonly dateEnd: CalendarDate | null;
  /** The date to check; the caller resolves Odoo's default of context today. */
  readonly date: CalendarDate;
}

/**
 * _is_in_contract: whether the version has a contract and is in effect on
 * `date`. It checks the version's own start/end, not the whole contract, so an
 * older version of a running contract answers false.
 */
export function isInContract(input: InContractInput): boolean {
  if (!input.contractDateStart) {
    return false;
  }
  return (
    compareCalendarDates(input.dateStart, input.date) <= 0 &&
    (input.dateEnd === null || compareCalendarDates(input.dateEnd, input.date) >= 0)
  );
}

// ---------------------------------------------------------------------------
// _is_overlapping_period (hr_version.py:573-589)
// ---------------------------------------------------------------------------

export interface OverlappingPeriodInput {
  readonly contractDateStart: CalendarDate | null;
  /** `version.date_start`. */
  readonly dateStart: CalendarDate;
  /** `version.date_end`. */
  readonly dateEnd: CalendarDate | null;
  readonly dateFrom: CalendarDate | null;
  readonly dateTo: CalendarDate | null;
}

/**
 * _is_overlapping_period: whether the version is in contract and in effect at
 * least one day of the inclusive period. It compares the version's date_start /
 * date_end, not the whole contract, and answers false without a contract or a
 * period bound. The `date_from or date.min` / `date_to or date.max` fallbacks
 * are dead after the guard, exactly as in Odoo.
 */
export function isOverlappingPeriod(input: OverlappingPeriodInput): boolean {
  if (!input.contractDateStart || !input.dateFrom || !input.dateTo) {
    return false;
  }
  const periodStart = input.dateFrom;
  const periodEnd = input.dateTo;
  const contractEnd = input.dateEnd ?? DATE_MAX;
  return (
    compareCalendarDates(periodStart, contractEnd) <= 0 &&
    compareCalendarDates(input.dateStart, periodEnd) <= 0
  );
}

// ---------------------------------------------------------------------------
// _check_dates (hr_version.py:256-294)
// ---------------------------------------------------------------------------

export interface VersionContractPeriod {
  readonly employeeId: bigint | null;
  readonly contractDateStart: CalendarDate | null;
  readonly contractDateEnd: CalendarDate | null;
  readonly active: boolean;
}

export interface CheckedVersionContractPeriod extends VersionContractPeriod {
  /** `version.employee_id.display_name`, used in the overlap message. */
  readonly employeeDisplayName: string;
}

export interface VersionDatesCheckInput {
  /** The versions being constrained (`self`), in recordset order. */
  readonly versions: readonly CheckedVersionContractPeriod[];
  /**
   * The other stored versions of the same employees: Odoo's `_read_group`
   * rows with `id not in self.ids`, `employee_id in self.employee_id` and
   * `contract_date_start != False`. `_read_group` runs with the default
   * `active_test=True`, so archived versions are absent; inactive rows are
   * ignored here too.
   */
  readonly existingVersions: readonly VersionContractPeriod[];
}

interface ContractPeriod {
  readonly start: CalendarDate;
  readonly end: CalendarDate | null;
}

/**
 * _check_dates: the date-ordering and contract-overlap constraint. Odoo raises
 * on the first bad record; the port returns that message, or null when every
 * version passes. Each checked version joins the employee's periods, so later
 * versions in the same call see earlier ones.
 */
export function checkVersionDates(input: VersionDatesCheckInput): string | null {
  const datesPerEmployee = new Map<bigint, ContractPeriod[]>();
  for (const existing of input.existingVersions) {
    if (existing.employeeId === null || existing.contractDateStart === null || !existing.active) {
      continue;
    }
    const periods = datesPerEmployee.get(existing.employeeId) ?? [];
    periods.push({ start: existing.contractDateStart, end: existing.contractDateEnd });
    datesPerEmployee.set(existing.employeeId, periods);
  }

  for (const version of input.versions) {
    if (!version.contractDateStart || version.employeeId === null) {
      continue;
    }
    if (
      version.contractDateEnd &&
      compareCalendarDates(version.contractDateStart, version.contractDateEnd) > 0
    ) {
      return `Start date (${version.contractDateStart}) must be earlier than contract end date (${version.contractDateEnd}).`;
    }
    if (!version.active) {
      continue;
    }

    const contractDateEnd = version.contractDateEnd ?? DATE_MAX;
    const periods = datesPerEmployee.get(version.employeeId) ?? [];
    let contractPeriodExists = false;
    for (const period of periods) {
      const dateTo = period.end ?? DATE_MAX;
      if (period.start === version.contractDateStart && dateTo === contractDateEnd) {
        contractPeriodExists = true;
        continue;
      }
      if (
        compareCalendarDates(period.start, contractDateEnd) <= 0 &&
        compareCalendarDates(version.contractDateStart, dateTo) <= 0
      ) {
        return (
          `${version.employeeDisplayName} already has a contract running during the selected period.\n\n` +
          'Please either:\n\n' +
          "- Change the start date so that it doesn't overlap with the existing contract, or\n" +
          '- Create a new employee if this employee should have multiple active contracts.'
        );
      }
    }
    if (!contractPeriodExists) {
      periods.push({ start: version.contractDateStart, end: version.contractDateEnd });
      datesPerEmployee.set(version.employeeId, periods);
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// check_contract_finished (hr_version.py:296-302)
// ---------------------------------------------------------------------------

export interface ContractDateValues {
  readonly contractDateStart: CalendarDate | null;
  readonly contractDateEnd: CalendarDate | null;
}

/** check_contract_finished: an open-ended contract cannot precede a new one. */
export function checkContractFinished(contract: ContractDateValues): string | null {
  if (contract.contractDateStart && !contract.contractDateEnd) {
    return 'Before creating a new contract, close the current one by setting an end date.';
  }
  return null;
}
