// Pure part of Odoo 20 hr.employee.get_internal_resume_lines.
// Source: odoo-old/addons/hr_skills/models/hr_employee.py (pinned
// 67611077d3ee):156-212.
// The res_id/res_model resolution, the sudo browse and the version search stay
// in the caller, which supplies the employee's versions in hr.version order
// (date_version) and whether the public employee can be read.

import type { CalendarDate } from '@odoo/addon-hr';

import { addDays, DATE_MAX, DATE_MIN, maxCalendarDate, minCalendarDate } from './dates';

/**
 * One hr.version row as the resume-line computation reads it. `jobTitle`
 * null is Odoo's empty Char; the dates are fields.Date values.
 */
export interface ResumeVersionRef {
  readonly id: bigint;
  readonly dateVersion: CalendarDate;
  readonly contractDateStart: CalendarDate | null;
  readonly contractDateEnd: CalendarDate | null;
  readonly jobTitle: string | null;
}

/**
 * One entry of the returned list. `dateEnd` null is Odoo's False (the
 * version list is open-ended or the last version has no contract end).
 */
export interface InternalResumeLine {
  readonly id: bigint;
  readonly jobTitle: string | null;
  readonly dateStart: CalendarDate;
  readonly dateEnd: CalendarDate | null;
}

export const RESUME_ACCESS_MESSAGE = 'You cannot access the resume of this employee.';

/**
 * The access guard of :162-163: Odoo raises AccessError when the public
 * employee cannot be read. The check itself (record rules, groups) is the
 * caller's; this returns the message or null.
 */
export function checkResumeAccess(hasReadAccess: boolean): string | null {
  return hasReadAccess ? null : RESUME_ACCESS_MESSAGE;
}

/**
 * `get_internal_resume_lines` (:156-212) for the interval computation:
 * consecutive versions sharing a job title and a continuous period merge into
 * one line spanning the first start to the last end; a title change or a gap
 * (a contract end before the next version) splits them; a version without a
 * title closes a running interval on the previous version. The result is
 * reversed, most recent first, as Odoo returns it.
 *
 * Faithful quirks: the closing date of an interval ended by a title-less last
 * version uses the start of the second-to-last version (:210, the loop's
 * `current_date_start`), and the last version's line ends at
 * `contract_date_end` without capping (:202).
 */
export function getInternalResumeLines(
  versions: readonly ResumeVersionRef[],
): InternalResumeLine[] {
  const result: InternalResumeLine[] = [];
  if (versions.length === 0) return result;

  let intervalDateStart: CalendarDate | null = null;
  // Only read when the loop ran, which is guaranteed when an interval is open.
  let currentDateStart: CalendarDate = DATE_MIN;

  for (let i = 0; i < versions.length - 1; i += 1) {
    const current = versions[i]!;
    const next = versions[i + 1]!;
    currentDateStart = maxCalendarDate(current.dateVersion, current.contractDateStart ?? DATE_MIN);
    const currentDateEnd = minCalendarDate(
      addDays(next.dateVersion, -1),
      current.contractDateEnd ?? DATE_MAX,
    );
    if (!current.jobTitle) {
      if (intervalDateStart) {
        const previous = versions[i - 1]!;
        result.push({
          id: previous.id,
          jobTitle: previous.jobTitle,
          dateStart: intervalDateStart,
          dateEnd: addDays(currentDateStart, -1),
        });
        intervalDateStart = null;
      }
    } else if (
      current.jobTitle !== next.jobTitle ||
      addDays(currentDateEnd, 1) !== next.dateVersion
    ) {
      result.push({
        id: current.id,
        jobTitle: current.jobTitle,
        dateStart: intervalDateStart ?? currentDateStart,
        dateEnd: currentDateEnd,
      });
      intervalDateStart = null;
    } else {
      intervalDateStart = intervalDateStart ?? currentDateStart;
    }
  }

  const lastVersion = versions[versions.length - 1]!;
  if (lastVersion.jobTitle) {
    currentDateStart = maxCalendarDate(
      lastVersion.dateVersion,
      lastVersion.contractDateStart ?? DATE_MIN,
    );
    result.push({
      id: lastVersion.id,
      jobTitle: lastVersion.jobTitle,
      dateStart: intervalDateStart ?? currentDateStart,
      dateEnd: lastVersion.contractDateEnd,
    });
  } else if (intervalDateStart) {
    const previous = versions[versions.length - 2]!;
    result.push({
      id: previous.id,
      jobTitle: previous.jobTitle,
      dateStart: intervalDateStart,
      dateEnd: addDays(currentDateStart, -1),
    });
  }
  return result.reverse();
}
