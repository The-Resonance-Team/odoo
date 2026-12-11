// Pure ports of the resource.calendar.leaves holiday timesheet helpers.
// Source: odoo-old/addons/project_timesheet_holidays/models/resource_calendar_leaves.py
//   _get_resource_calendars  :15-23
//   _work_time_per_day       :25-119 (merge :45-91, interval intersection :93-119)
// The searches, the read groups and the attendance interval builder stay in
// the caller; this module only folds their results.

export interface CalendarLeaveRef {
  readonly id: bigint;
  /** `calendar_id`; null when the leave is company-wide. */
  readonly calendarId: bigint | null;
  readonly companyId: bigint | null;
}

export interface CalendarRef {
  readonly id: bigint;
  readonly companyId: bigint | null;
}

/**
 * `_get_resource_calendars` (:15-23): the calendars of the leaves that have
 * one, plus every calendar of the company of a leave without a calendar. A
 * company-less leave always also matches company-less calendars
 * (`company_id.ids + [False]`). The recordset union keeps first-seen order;
 * `calendars` is the caller's search result.
 */
export function getResourceCalendarIds(
  leaves: readonly CalendarLeaveRef[],
  calendars: readonly CalendarRef[],
): readonly bigint[] {
  const result: bigint[] = [];
  const seen = new Set<bigint>();
  for (const leave of leaves) {
    if (leave.calendarId === null || seen.has(leave.calendarId)) continue;
    seen.add(leave.calendarId);
    result.push(leave.calendarId);
  }
  if (!leaves.some((leave) => leave.calendarId === null)) return result;
  const companies = new Set<bigint | null>([null]);
  for (const leave of leaves) {
    if (leave.calendarId === null) companies.add(leave.companyId);
  }
  for (const calendar of calendars) {
    if (!companies.has(calendar.companyId) || seen.has(calendar.id)) continue;
    seen.add(calendar.id);
    result.push(calendar.id);
  }
  return result;
}

export interface CalendarLeave {
  readonly id: bigint;
  readonly dateFrom: Date;
  readonly dateTo: Date;
}

/**
 * One `_read_group` row of `_work_time_per_day` (:49-70): either grouped by
 * calendar (leaves that have one) or by company (leaves without a calendar).
 * `leaves` is the `id:recordset` aggregate, `resourceIds` the
 * `resource_id:recordset` aggregate; the date aggregates are the min/max of
 * the leaves.
 */
export interface LeaveGroup {
  readonly calendarId?: bigint | null;
  readonly companyId?: bigint | null;
  readonly leaves: readonly CalendarLeave[];
  readonly resourceIds: readonly bigint[];
}

export interface CalendarLeaveData {
  readonly calendarId: bigint;
  readonly companyId: bigint | null;
  /** The leave union, first-seen order (Odoo recordset `|`). */
  readonly leaves: readonly CalendarLeave[];
  readonly resourceIds: readonly bigint[];
  readonly dateFrom: Date;
  readonly dateTo: Date;
}

function unionById(
  left: readonly CalendarLeave[],
  right: readonly CalendarLeave[],
): readonly CalendarLeave[] {
  const seen = new Set<bigint>();
  const result: CalendarLeave[] = [];
  for (const leave of [...left, ...right]) {
    if (seen.has(leave.id)) continue;
    seen.add(leave.id);
    result.push(leave);
  }
  return result;
}

function unionIds(left: readonly bigint[], right: readonly bigint[]): readonly bigint[] {
  const result: bigint[] = [];
  const seen = new Set<bigint>();
  for (const id of [...left, ...right]) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

/**
 * The merge of `_work_time_per_day` (:45-91): per calendar, the leaves, the
 * resources and the `[min date_from, max date_to]` window, extended by the
 * company-wide leaves of the same company. A calendar with a company ignores
 * another company's global leaves; a company-less calendar accepts all
 * (`if calendar_company and calendar_company != company: continue`).
 * `calendars` must contain every calendar of `calendarGroups` (Odoo indexes
 * `calendars_dict[calendar_id]`), in the caller's recordset order.
 */
export function mergeCalendarLeaveData(input: {
  readonly calendarGroups: readonly LeaveGroup[];
  readonly companyGroups: readonly LeaveGroup[];
  readonly calendars: readonly CalendarRef[];
}): readonly CalendarLeaveData[] {
  interface MutableData {
    calendarId: bigint;
    companyId: bigint | null;
    leaves: readonly CalendarLeave[];
    resourceIds: readonly bigint[];
  }
  const byCalendar = new Map<bigint, MutableData>();
  for (const group of input.calendarGroups) {
    if (group.calendarId == null) continue;
    const calendar = input.calendars.find((entry) => entry.id === group.calendarId);
    byCalendar.set(group.calendarId, {
      calendarId: group.calendarId,
      companyId: calendar ? calendar.companyId : null,
      leaves: [...group.leaves],
      resourceIds: [...group.resourceIds],
    });
  }
  for (const group of input.companyGroups) {
    for (const calendar of input.calendars) {
      if (calendar.companyId !== null && calendar.companyId !== (group.companyId ?? null)) {
        continue;
      }
      const existing = byCalendar.get(calendar.id);
      if (existing) {
        existing.leaves = unionById(group.leaves, existing.leaves);
        existing.resourceIds = unionIds(group.resourceIds, existing.resourceIds);
      } else {
        byCalendar.set(calendar.id, {
          calendarId: calendar.id,
          companyId: calendar.companyId,
          leaves: [...group.leaves],
          resourceIds: [...group.resourceIds],
        });
      }
    }
  }
  return [...byCalendar.values()].map((data) => {
    let dateFrom = data.leaves[0]?.dateFrom ?? new Date(0);
    let dateTo = data.leaves[0]?.dateTo ?? new Date(0);
    for (const leave of data.leaves) {
      if (leave.dateFrom < dateFrom) dateFrom = leave.dateFrom;
      if (leave.dateTo > dateTo) dateTo = leave.dateTo;
    }
    return {
      calendarId: data.calendarId,
      companyId: data.companyId,
      leaves: data.leaves,
      resourceIds: data.resourceIds,
      dateFrom,
      dateTo,
    };
  });
}

export interface WorkInterval {
  readonly start: Date;
  readonly stop: Date;
}

/** A day key ('YYYY-MM-DD') and the worked hours on it. */
export type WorkTimeDayEntries = readonly (readonly [day: string, hours: number])[];

/** One calendar of the work hours data: leave id → resource id → days. */
export type WorkTimeCalendarEntries = ReadonlyMap<
  bigint,
  ReadonlyMap<bigint | null, WorkTimeDayEntries>
>;

/**
 * `_work_time_per_day`'s result (:97): calendar id → leave id → resource id
 * (null is Odoo's `False`) → sorted (day, hours) entries.
 */
export type WorkTimePerDay = ReadonlyMap<bigint, WorkTimeCalendarEntries>;

export interface WorkTimePerDayInput {
  readonly calendarData: readonly CalendarLeaveData[];
  /** `calendar._attendance_intervals_batch(from, to, resources_per_tz)` per resource. */
  readonly workIntervals: (
    calendarId: bigint,
    resourceId: bigint | null,
    dateFrom: Date,
    dateTo: Date,
  ) => readonly WorkInterval[];
  /**
   * Day of an instant in the work interval's timezone: Odoo keys the hours by
   * `tmp_start.astimezone(date_from.tzinfo).date()`, i.e. the resource's
   * timezone, or the calendar company timezone for the `False` resource. The
   * caller knows those timezones; the default is the UTC day.
   */
  readonly dayOf?: (instant: Date, resourceId: bigint | null) => string;
}

function utcDay(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}

/**
 * The interval intersection of `_work_time_per_day` (:93-119): for each
 * leave and each resource (or the `False` resource when the calendar has no
 * resources), the work intervals overlapping the leave are clipped to it and
 * their hours summed per day. Touching intervals do not overlap. The result
 * keeps every leave/resource key with its sorted entries, as the defaultdict
 * does.
 */
export function computeWorkTimePerDay(input: WorkTimePerDayInput): WorkTimePerDay {
  const dayOf = input.dayOf ?? ((instant: Date) => utcDay(instant));
  const results = new Map<bigint, Map<bigint, Map<bigint | null, WorkTimeDayEntries>>>();
  for (const data of input.calendarData) {
    const byLeave = new Map<bigint, Map<bigint | null, WorkTimeDayEntries>>();
    results.set(data.calendarId, byLeave);
    for (const leave of data.leaves) {
      const byResource = new Map<bigint | null, WorkTimeDayEntries>();
      byLeave.set(leave.id, byResource);
      const resourceIds: readonly (bigint | null)[] =
        data.resourceIds.length > 0 ? data.resourceIds : [null];
      for (const resourceId of resourceIds) {
        const dayHours = new Map<string, number>();
        for (const interval of input.workIntervals(
          data.calendarId,
          resourceId,
          data.dateFrom,
          data.dateTo,
        )) {
          if (interval.stop > leave.dateFrom && interval.start < leave.dateTo) {
            const start = interval.start > leave.dateFrom ? interval.start : leave.dateFrom;
            const stop = interval.stop < leave.dateTo ? interval.stop : leave.dateTo;
            const day = dayOf(start, resourceId);
            dayHours.set(
              day,
              (dayHours.get(day) ?? 0) + (stop.getTime() - start.getTime()) / 3_600_000,
            );
          }
        }
        byResource.set(
          resourceId,
          [...dayHours.entries()].sort(([left], [right]) =>
            left < right ? -1 : left > right ? 1 : 0,
          ),
        );
      }
    }
  }
  return results;
}
