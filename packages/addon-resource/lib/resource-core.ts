// Pure ports of the resource.resource core helpers and checks.
// Source: odoo-old/addons/resource/models/resource_resource.py
// (pinned 67611077d3ee)
//   hours_per_week / hours_per_day :58-61
//   _check_time_efficiency        :67-70
//   _get_calendars_validity_within_period :192-216 (calendar mapping)
//   _is_fully_flexible            :268-272
//   _get_calendar_data_at         :274-288
//   _is_flexible                 :290-294
//   _get_resources_per_tz        :533-540
// and the calendar predicates they delegate to:
//   resource_calendar.py _is_flexible :105-110, _is_fully_flexible :112-117
// Intervals and recordsets stay in the caller.

export interface CalendarHours {
  readonly hoursPerWeek: number;
  readonly hoursPerDay: number;
}

/**
 * `hours_per_week` / `hours_per_day` (resource_resource.py:58-61): related to
 * the calendar, readonly. A missing calendar reads as Odoo's Float default 0.
 */
export function computeResourceHours(calendar: CalendarHours | null): CalendarHours {
  return {
    hoursPerWeek: calendar ? calendar.hoursPerWeek : 0,
    hoursPerDay: calendar ? calendar.hoursPerDay : 0,
  };
}

export const TIME_EFFICIENCY_ERROR = 'Time efficiency must be strictly positive';

/**
 * `_check_time_efficiency` (resource_resource.py:67-70): the SQL CHECK
 * `time_efficiency > 0`. Returns Odoo's message or null; NaN fails the check.
 */
export function checkTimeEfficiency(timeEfficiency: number): string | null {
  return timeEfficiency > 0 ? null : TIME_EFFICIENCY_ERROR;
}

export interface ResourceCalendarRef {
  readonly id: bigint;
  readonly calendarId: bigint | null;
}

/**
 * The calendar mapping of `_get_calendars_validity_within_period`
 * (resource_resource.py:192-216): a resource maps to its calendar; an empty
 * recordset maps Odoo's `False` key to the default company calendar (the
 * default company's, else the current company's). The Intervals validity is
 * not ported.
 */
export function getCalendarsWithinPeriod(
  resources: readonly ResourceCalendarRef[],
  defaultCompanyCalendarId: bigint | null,
  currentCompanyCalendarId: bigint | null,
): ReadonlyMap<bigint | null, bigint | null> {
  if (resources.length === 0) {
    return new Map([[null, defaultCompanyCalendarId ?? currentCompanyCalendarId]]);
  }
  return new Map(resources.map((resource) => [resource.id, resource.calendarId]));
}

/**
 * `_is_flexible` (resource_resource.py:290-294) and
 * `resource.calendar._is_flexible` (resource_calendar.py:105-110): a flexible
 * calendar is of type `undefined`.
 */
export function isFlexible(calendarType: string | null): boolean {
  return calendarType === 'undefined';
}

export interface FlexibleCalendarValues {
  readonly calendarType: string | null;
  readonly hoursPerWeek: number;
  readonly hoursPerDay: number;
}

/**
 * `_is_fully_flexible` (resource_resource.py:268-272) and
 * `resource.calendar._is_fully_flexible` (resource_calendar.py:112-117): a
 * flexible calendar without weekly or daily hours target. An unset calendar is
 * not fully flexible.
 */
export function isFullyFlexible(calendar: FlexibleCalendarValues | null): boolean {
  if (calendar === null) {
    return false;
  }
  return isFlexible(calendar.calendarType) && !calendar.hoursPerWeek && !calendar.hoursPerDay;
}

export interface ResourceCalendarDataValues {
  readonly id: bigint;
  readonly calendarId: bigint | null;
  readonly hoursPerWeek: number;
  readonly hoursPerDay: number;
}

export interface ResourceCalendarData {
  readonly resourceCalendarId: bigint | null;
  readonly hoursPerWeek: number;
  readonly hoursPerDay: number;
}

/**
 * `_get_calendar_data_at` (resource_resource.py:274-288): the calendar and its
 * hours for each resource. `date_target` and `tz` are unused in the base
 * implementation (hr overrides them); the map is keyed by resource id here.
 */
export function getCalendarDataAt(
  resources: readonly ResourceCalendarDataValues[],
): ReadonlyMap<bigint, ResourceCalendarData> {
  return new Map(
    resources.map((resource) => [
      resource.id,
      {
        resourceCalendarId: resource.calendarId,
        hoursPerWeek: resource.hoursPerWeek,
        hoursPerDay: resource.hoursPerDay,
      },
    ]),
  );
}

export interface ResourceTimezone {
  readonly id: bigint;
  readonly tz: string;
}

/**
 * `_get_resources_per_tz` (resource_resource.py:533-540): resources grouped by
 * timezone, as the `resources_per_tz` input of the calendar interval methods.
 * Odoo groups by `ZoneInfo(tz)`; the canonical timezone name is the key here,
 * and each group keeps the input order. `tz` is required in Odoo.
 */
export function groupResourcesByTz(
  resources: readonly ResourceTimezone[],
): ReadonlyMap<string, readonly bigint[]> {
  const groups = new Map<string, bigint[]>();
  for (const resource of resources) {
    const ids = groups.get(resource.tz) ?? [];
    ids.push(resource.id);
    groups.set(resource.tz, ids);
  }
  return groups;
}

/**
 * The `calendar_id` domain (resource_resource.py:52-57):
 * `[('company_id', '=', company_id)]`. Odoo's `=` with `False` matches the
 * unset company, so null matches null.
 */
export function matchesCalendarCompanyDomain(
  calendarCompanyId: bigint | null,
  resourceCompanyId: bigint | null,
): boolean {
  return calendarCompanyId === resourceCompanyId;
}
