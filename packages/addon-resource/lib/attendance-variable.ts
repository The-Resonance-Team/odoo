// Pure port of the variable-calendar attendance collision check.
// Source: odoo-old/addons/resource/models/resource_calendar_attendance.py
// (pinned 67611077d3ee): _format_attendance :91-100,
// _check_attendances_variable_for_calendar :141-199.

import { checkAttendanceForDate } from './attendance-checks';
import type { RecurrentAttendance, RecurrentAttendanceWithDate } from './attendance-types';
import { dayNumber, toIsoDate } from './plain-date';
import type { RecurrenceNode } from './recurrency';
import { getCollisionNewRecurrency } from './recurrency';

/**
 * `_format_attendance` (resource_calendar_attendance.py:91-100): the plain
 * recurrence descriptor. `until` stays null when the recurrence is open
 * ended (Odoo stores `date.max`). A recurring line without a type is treated
 * as weekly, the field's default.
 */
export function formatAttendance(attendance: RecurrentAttendanceWithDate): RecurrenceNode {
  const interval = attendance.recurrencyInterval ?? 0;
  return {
    ids: new Set([attendance.id]),
    period: attendance.recurrencyType === 'days' ? interval : 7 * interval,
    date: attendance.date,
    excludedOccurrences: new Set(attendance.recurrencyExcludedOccurrences ?? []),
    until: attendance.recurrencyUntil,
    maxId: attendance.id,
  };
}

interface AdHocGroup {
  readonly date: Date;
  readonly attendances: RecurrentAttendance[];
}

/**
 * `_check_attendances_variable_for_calendar`
 * (resource_calendar_attendance.py:141-199): recurring lines are compared
 * pairwise into a collision tree; each new overlap is checked for duration,
 * mixed types and time overlap against the lines it gathers. Ad-hoc lines are
 * then checked against every tree node that falls on their date. Returns the
 * first issue Odoo would raise, including 'Too Complex Calendar' past 1000
 * nodes, or null.
 *
 * The Odoo method reads the colliding rows back from the database; the port
 * takes every candidate as input. Recurring lines without a date are skipped
 * (Odoo would fail on them; a variable calendar never stores one).
 */
export function checkVariableCalendarAttendances(
  attendances: readonly RecurrentAttendance[],
  idsToCheck: ReadonlySet<number>,
): string | null {
  const byId = new Map(attendances.map((attendance) => [attendance.id, attendance]));
  const recurring = attendances.filter(
    (attendance): attendance is RecurrentAttendanceWithDate =>
      attendance.recurrency === true && attendance.date != null,
  );
  const recurrentLeaves = recurring.map(formatAttendance);

  const adHoc = new Map<number, AdHocGroup>();
  for (const attendance of attendances) {
    if (attendance.recurrency || attendance.date == null) {
      continue;
    }
    const key = dayNumber(attendance.date);
    const group = adHoc.get(key);
    if (group) {
      group.attendances.push(attendance);
    } else {
      adHoc.set(key, { date: attendance.date, attendances: [attendance] });
    }
  }

  const collisionTree: RecurrenceNode[] = [...recurrentLeaves];
  let currentLevel: RecurrenceNode[] = [...recurrentLeaves];
  while (currentLevel.length > 0) {
    if (collisionTree.length > 1000) {
      return 'Too Complex Calendar';
    }
    const nextLevel: RecurrenceNode[] = [];
    for (const node of currentLevel) {
      for (const leaf of recurrentLeaves) {
        if (node.maxId >= leaf.maxId) {
          continue;
        }
        const collision = getCollisionNewRecurrency(node, leaf);
        if (!collision) {
          continue;
        }
        const ids = new Set([...node.ids, ...leaf.ids]);
        if ([...ids].some((id) => idsToCheck.has(id))) {
          const involved = [...ids]
            .map((id) => byId.get(id))
            .filter((attendance): attendance is RecurrentAttendance => attendance != null);
          const issue = checkAttendanceForDate(involved, collision.date);
          if (issue) {
            return issue;
          }
        }
        nextLevel.push({ ids, ...collision, maxId: leaf.maxId });
      }
    }
    collisionTree.push(...nextLevel);
    currentLevel = nextLevel;
  }

  for (const [day, group] of adHoc) {
    const idsInConflict = new Set<number>();
    for (const node of collisionTree) {
      const daysDiff = day - dayNumber(node.date);
      if (daysDiff >= 0 && node.period > 0 && daysDiff % node.period === 0) {
        if (!node.excludedOccurrences.has(toIsoDate(group.date))) {
          for (const id of node.ids) {
            idsInConflict.add(id);
          }
        }
      }
    }
    const toValidate = new Map<number, RecurrentAttendance>();
    for (const attendance of group.attendances) {
      toValidate.set(attendance.id, attendance);
    }
    for (const id of idsInConflict) {
      const attendance = byId.get(id);
      if (attendance) {
        toValidate.set(id, attendance);
      }
    }
    if (toValidate.size > 1) {
      const issue = checkAttendanceForDate([...toValidate.values()], group.date);
      if (issue) {
        return issue;
      }
    }
  }

  return null;
}
