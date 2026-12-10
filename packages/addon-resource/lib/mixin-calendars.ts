// Pure ports of the resource.mixin calendar reads and batch grouping.
// Source: odoo-old/addons/resource/models/resource_mixin.py (pinned 67611077d3ee)
//   _get_calendars            :82-91
//   _get_hours_per_week_batch :93-99
//   _get_hours_per_day_batch  :101-107
//   grouping of _get_work_days_data_batch :133-137,
//   _get_leave_days_data_batch :177-179, _list_work_time_per_day :231-234
//   result conversion :150-151, :201-202
// Calendar interval computations stay in the caller.

export interface MixinCalendarRecord {
  readonly id: bigint;
  readonly calendarId: bigint | null;
}

export interface ResourceCalendarHours {
  readonly id: bigint;
  readonly hoursPerWeek: number;
  readonly hoursPerDay: number;
}

/**
 * `_get_calendars` (resource_mixin.py:82-91): each record's calendar. The base
 * implementation ignores `date_from`; hr overrides it with the contract
 * version valid at that date.
 */
export function getCalendars(
  records: readonly MixinCalendarRecord[],
): ReadonlyMap<bigint, bigint | null> {
  return new Map(records.map((record) => [record.id, record.calendarId]));
}

function getCalendarHours(
  records: readonly MixinCalendarRecord[],
  calendars: readonly ResourceCalendarHours[],
  field: 'hoursPerWeek' | 'hoursPerDay',
): ReadonlyMap<bigint, number> {
  const hoursById = new Map(calendars.map((calendar) => [calendar.id, calendar[field]]));
  return new Map(
    records.map((record) => [
      record.id,
      record.calendarId === null ? 0 : (hoursById.get(record.calendarId) ?? 0),
    ]),
  );
}

/**
 * `_get_hours_per_week_batch` (resource_mixin.py:93-99): each record's calendar
 * weekly hours. A missing calendar reads as Odoo's Float default 0.
 */
export function getHoursPerWeekBatch(
  records: readonly MixinCalendarRecord[],
  calendars: readonly ResourceCalendarHours[],
): ReadonlyMap<bigint, number> {
  return getCalendarHours(records, calendars, 'hoursPerWeek');
}

/**
 * `_get_hours_per_day_batch` (resource_mixin.py:101-107): each record's calendar
 * daily hours. A missing calendar reads as Odoo's Float default 0.
 */
export function getHoursPerDayBatch(
  records: readonly MixinCalendarRecord[],
  calendars: readonly ResourceCalendarHours[],
): ReadonlyMap<bigint, number> {
  return getCalendarHours(records, calendars, 'hoursPerDay');
}

/**
 * Grouping by calendar used by the batch methods (resource_mixin.py:133-137,
 * :177-179, :231-234): records under their calendar, or under the override
 * when one is given (`calendar or record.resource_calendar_id`). Map insertion
 * order keeps the recordset order, as Odoo's defaultdict of recordsets does.
 */
export function groupRecordIdsByCalendar(
  records: readonly MixinCalendarRecord[],
  overrideCalendarId: bigint | null = null,
): ReadonlyMap<bigint | null, bigint[]> {
  const groups = new Map<bigint | null, bigint[]>();
  for (const record of records) {
    const calendarId = overrideCalendarId ?? record.calendarId;
    const ids = groups.get(calendarId) ?? [];
    ids.push(record.id);
    groups.set(calendarId, ids);
  }
  return groups;
}

export interface MixinResourceRecord {
  readonly id: bigint;
  /** `resource_id` (required on the mixin). */
  readonly resourceId: bigint;
}

/**
 * The "resource: result" to "record: result" conversion of the batch methods
 * (resource_mixin.py:150-151, :201-202): records sharing a resource collapse
 * to the last record id, in the order the resources first appear (Odoo builds
 * the id map by comprehension, then iterates `self.mapped('resource_id')`).
 * A missing resource result throws, like Odoo's `KeyError`.
 */
export function mapResourceResultsToRecords<T>(
  records: readonly MixinResourceRecord[],
  results: ReadonlyMap<bigint, T>,
): ReadonlyMap<bigint, T> {
  const recordIdByResourceId = new Map<bigint, bigint>();
  for (const record of records) {
    recordIdByResourceId.set(record.resourceId, record.id);
  }
  const result = new Map<bigint, T>();
  const seen = new Set<bigint>();
  for (const record of records) {
    if (seen.has(record.resourceId)) {
      continue;
    }
    seen.add(record.resourceId);
    if (!results.has(record.resourceId)) {
      throw new Error(`No result for resource ${record.resourceId}`);
    }
    result.set(
      recordIdByResourceId.get(record.resourceId) as bigint,
      results.get(record.resourceId) as T,
    );
  }
  return result;
}
