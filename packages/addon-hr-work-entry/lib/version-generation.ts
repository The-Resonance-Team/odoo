// Pure port of the hr.version work entry values generation.
// Source: odoo-old/addons/hr_work_entry/models/hr_version.py:283-459 and
// :505-532 (pinned 67611077d3ee). The ORM searches, the generation loop
// (_generate_work_entries :593) and the cron stay with the caller: expected
// attendances and the resource.calendar.leaves records are inputs.

import type {
  CalendarLeave,
  SourceInterval,
  VersionRef,
  WorkEntryType,
  WorkEntryVal,
} from './types';
import { emptySourceIntervals, sourceIntervals, type SourceIntervals } from './intervals';
import type { WorkEntryGenerationHooks } from './hooks';
import { calendarDateAt } from './local-datetime';
import {
  getBypassingWorkEntryTypeCodes,
  getDefaultWorkEntryTypeId,
  getIntervalWorkEntryType,
  getMoreValsAttendanceInterval,
  getMoreValsLeaveInterval,
  getNoWetOrWetMatch,
} from './work-entry-type';
import {
  getIntervalLeaveWorkEntryType,
  getLeaveWorkEntryTypeDates,
  getValidLeaveIntervals,
} from './leave-intervals';
import {
  getRealAttendanceWorkEntryVals,
  getRealAttendances,
  getRealLeavesStatic,
  getRealLeavesStaticAttendance,
  getRealWorkedLeaves,
  hasStaticWorkEntries,
} from './real-intervals';

export interface VersionGenerationInput {
  readonly versions: readonly VersionRef[];
  readonly dateStart: Date;
  readonly dateStop: Date;
  /** {resource_id: Intervals}, from _get_attendance_intervals (out of scope). */
  readonly expectedAttendancesByResource: ReadonlyMap<bigint | null, SourceIntervals>;
  /** The resource.calendar.leaves records of the period. */
  readonly leaves: readonly CalendarLeave[];
  readonly workEntryTypes?: readonly WorkEntryType[];
  readonly genericAttendanceWorkEntryTypeId?: bigint | null;
  readonly genericLeaveWorkEntryTypeId: bigint | null;
  readonly hooks?: WorkEntryGenerationHooks;
}

/**
 * _get_version_work_entries_values (:283-459): the raw work entry values of
 * the versions over a period. For each version: expected attendances, leaves
 * clipped to the period and filtered, absence leaves replacing the
 * attendances they overlap, working-time leaves producing worked leave
 * entries, and the real attendances left after both kinds of leaves. The
 * branch selecting the generated leave intervals depends on the calendar
 * type (fully flexible, flexible, static or attendance based).
 */
export function getVersionWorkEntriesValues(input: VersionGenerationInput): WorkEntryVal[] {
  const hooks = input.hooks ?? {};
  const versionVals: WorkEntryVal[] = [];
  const bypassingCodes = (hooks.getBypassingWorkEntryTypeCodes ?? getBypassingWorkEntryTypeCodes)();
  const validLeaveIntervals = hooks.getValidLeaveIntervals ?? getValidLeaveIntervals;
  const moreAttendance = hooks.getMoreValsAttendanceInterval ?? getMoreValsAttendanceInterval;
  const moreLeave = hooks.getMoreValsLeaveInterval ?? getMoreValsLeaveInterval;
  const intervalType = hooks.getIntervalWorkEntryType ?? getIntervalWorkEntryType;
  const staticWorkEntries = hooks.hasStaticWorkEntries ?? hasStaticWorkEntries;
  const attendanceIntervals = hooks.attendanceIntervals ?? (() => emptySourceIntervals());
  const realAttendancesOf = hooks.getRealAttendances ?? getRealAttendances;
  const realLeavesStatic = hooks.getRealLeavesStatic ?? getRealLeavesStatic;
  const realLeavesStaticAttendance =
    hooks.getRealLeavesStaticAttendance ?? getRealLeavesStaticAttendance;
  const realWorkedLeavesOf = hooks.getRealWorkedLeaves ?? getRealWorkedLeaves;
  const defaultTypeFor = (version: VersionRef): bigint | null =>
    hooks.getDefaultWorkEntryTypeId
      ? hooks.getDefaultWorkEntryTypeId(version)
      : getDefaultWorkEntryTypeId({
          countryCode: version.countryCode,
          workEntryTypes: input.workEntryTypes ?? [],
          genericAttendanceWorkEntryTypeId: input.genericAttendanceWorkEntryTypeId ?? null,
        });
  const leaveTypeHook = hooks.getLeaveWorkEntryType;
  const leaveTypeDates =
    hooks.getLeaveWorkEntryTypeDates ??
    ((leave, from, to, employeeId) =>
      getLeaveWorkEntryTypeDates(
        leave,
        from,
        to,
        employeeId,
        leaveTypeHook ? (record) => leaveTypeHook(record) : undefined,
      ));
  const intervalLeaveType = (
    interval: SourceInterval,
    leaves: readonly SourceInterval[],
    codes: readonly string[],
    values: Parameters<typeof getIntervalLeaveWorkEntryType>[3],
  ): bigint | null =>
    hooks.getIntervalLeaveWorkEntryType
      ? hooks.getIntervalLeaveWorkEntryType(interval, leaves, codes, values)
      : getIntervalLeaveWorkEntryType(interval, leaves, codes, {
          ...values,
          getLeaveWorkEntryTypeDates: leaveTypeDates,
        });

  // {resource: resource.calendar.leaves}, the all_leaves_by_resource map (:324-326)
  const allLeavesByResource = new Map<bigint | null, CalendarLeave[]>();
  for (const leave of input.leaves) {
    const leaves = allLeavesByResource.get(leave.resourceId) ?? [];
    leaves.push(leave);
    allLeavesByResource.set(leave.resourceId, leaves);
  }

  for (const version of input.versions) {
    const resourceId = version.resourceId;
    const tz = version.tz;
    const expectedAttendances =
      input.expectedAttendancesByResource.get(resourceId) ?? emptySourceIntervals();

    // A leave can be global (no resource) or belong to the employee resource;
    // it is clipped to the period and filtered by the version (:334-365).
    const resourcesList: (bigint | null)[] = [null, resourceId];
    const leaveResult = new Map<bigint | null, SourceInterval[]>();
    const workResult = new Map<bigint | null, SourceInterval[]>();
    const candidateLeaves = [
      ...(allLeavesByResource.get(null) ?? []),
      ...(allLeavesByResource.get(resourceId) ?? []),
    ];
    for (const leave of candidateLeaves) {
      for (const resource of resourcesList) {
        // Global time off is not for this calendar (:340-342).
        if (
          resource != null &&
          leave.calendarId != null &&
          leave.calendarId !== version.calendarId &&
          leave.resourceId == null
        ) {
          continue;
        }
        const leaveInterval: SourceInterval = [
          new Date(Math.max(input.dateStart.getTime(), leave.dateFrom.getTime())),
          new Date(Math.min(input.dateStop.getTime(), leave.dateTo.getTime())),
          [leave],
        ];
        const valid = validLeaveIntervals(expectedAttendances, leaveInterval);
        if (valid.length === 0) continue;
        const target = leave.countAs === 'absence' ? leaveResult : workResult;
        const intervals = target.get(resource) ?? [];
        intervals.push(...valid);
        target.set(resource, intervals);
      }
    }

    const leavesByResource = new Map<bigint | null, SourceIntervals>();
    const workedLeavesByResource = new Map<bigint | null, SourceIntervals>();
    for (const resource of resourcesList) {
      leavesByResource.set(resource, sourceIntervals(leaveResult.get(resource) ?? [], true));
      workedLeavesByResource.set(resource, sourceIntervals(workResult.get(resource) ?? [], true));
    }
    const leaves = leavesByResource.get(resourceId) ?? emptySourceIntervals();
    const workedLeaves = workedLeavesByResource.get(resourceId) ?? emptySourceIntervals();

    let realLeaves: SourceIntervals;
    if (version.fullyFlexible) {
      realLeaves = leaves;
    } else if (version.flexible) {
      // One-day leaves keep their exact span, multi-day ones are intersected
      // with the static schedule (:370-385).
      const oneDayLeaves = sourceIntervals(
        [...leaves].filter(
          (leave) => calendarDateAt(leave[0], tz) === calendarDateAt(leave[1], tz),
        ),
        true,
      );
      const multiDayLeaves = leaves.difference(oneDayLeaves);
      const staticAttendances = attendanceIntervals(
        version.calendarId,
        input.dateStart,
        input.dateStop,
        resourceId,
      );
      realLeaves = staticAttendances.intersection(multiDayLeaves).union(oneDayLeaves);
    } else if (staticWorkEntries(version) || leaves.isEmpty) {
      realLeaves = realLeavesStatic(leaves, expectedAttendances);
    } else {
      const staticAttendances = attendanceIntervals(
        version.calendarId,
        input.dateStart,
        input.dateStop,
        resourceId,
      );
      realLeaves = realLeavesStaticAttendance(leaves, staticAttendances);
    }

    const realWorkedLeaves = realWorkedLeavesOf(workedLeaves, realLeaves);
    // The first real_attendances assignment of the source is overwritten
    // before any use; only this one is effective (:368 and :399).
    const realAttendances = realAttendancesOf(expectedAttendances, leaves, workedLeaves);

    // A leave period can be linked to several resource.calendar.leaves (:401-408).
    const splitLeaves: SourceInterval[] = [];
    for (const leaveInterval of leaves) {
      if (leaveInterval[2].length > 1) {
        for (const record of leaveInterval[2]) {
          splitLeaves.push([leaveInterval[0], leaveInterval[1], [record]]);
        }
      } else {
        splitLeaves.push(leaveInterval);
      }
    }

    // Preserve the original boundaries when working-time leaves overlap; the
    // interval engine merges their payloads over the combined period (:410-421).
    const rawWorkedLeaves = workResult.get(resourceId) ?? [];
    const boundaries = [
      ...new Set(rawWorkedLeaves.flatMap(([start, stop]) => [start.getTime(), stop.getTime()])),
    ].sort((left, right) => left - right);
    const splitWorkedLeaves: SourceInterval[] = [];
    for (const [start, stop, records] of realWorkedLeaves) {
      const points = [
        start.getTime(),
        ...boundaries.filter((boundary) => boundary > start.getTime() && boundary < stop.getTime()),
        stop.getTime(),
      ];
      for (let index = 0; index + 1 < points.length; index += 1) {
        splitWorkedLeaves.push([new Date(points[index]), new Date(points[index + 1]), records]);
      }
    }

    versionVals.push(
      ...getRealAttendanceWorkEntryVals({
        intervals: realAttendances,
        employeeId: version.employeeId,
        versionId: version.id,
        companyId: version.companyId,
        defaultWorkEntryTypeId: defaultTypeFor(version),
        getIntervalWorkEntryType: intervalType,
        getMoreValsAttendanceInterval: moreAttendance,
      }),
    );

    for (const interval of splitWorkedLeaves) {
      const workEntryTypeId = intervalLeaveType(interval, rawWorkedLeaves, bypassingCodes, {
        employeeId: version.employeeId,
        genericLeaveWorkEntryTypeId: input.genericLeaveWorkEntryTypeId,
      });
      versionVals.push({
        dateStart: interval[0],
        dateStop: interval[1],
        workEntryTypeId,
        employeeId: version.employeeId,
        versionId: version.id,
        companyId: version.companyId,
        ...Object.fromEntries(moreLeave(interval, rawWorkedLeaves)),
      });
    }

    const leavesOverAttendances = sourceIntervals(splitLeaves, true).intersection(realLeaves);
    for (const interval of realLeaves) {
      // A leave on a non-working day is not generated (:438-446).
      if (interval[0].getTime() === interval[1].getTime()) continue;
      const leavesOverInterval = [...leavesOverAttendances].filter(
        (leave) => leave[0] >= interval[0] && leave[1] <= interval[1],
      );
      for (const covered of leavesOverInterval) {
        const leaveInterval: SourceInterval = [covered[0], covered[1], interval[2]];
        const leaveEntryTypeId = intervalLeaveType(leaveInterval, splitLeaves, bypassingCodes, {
          employeeId: version.employeeId,
          genericLeaveWorkEntryTypeId: input.genericLeaveWorkEntryTypeId,
        });
        const intervalLeaves = splitLeaves.filter((leave) => {
          const record = leave[2][0];
          return !record || getNoWetOrWetMatch(record, leaveEntryTypeId);
        });
        versionVals.push({
          dateStart: leaveInterval[0],
          dateStop: leaveInterval[1],
          workEntryTypeId: leaveEntryTypeId,
          employeeId: version.employeeId,
          companyId: version.companyId,
          versionId: version.id,
          // Odoo passes the outer interval to the hook here (:453-456).
          ...Object.fromEntries(moreLeave(interval, intervalLeaves)),
        });
      }
    }
  }
  return versionVals;
}
