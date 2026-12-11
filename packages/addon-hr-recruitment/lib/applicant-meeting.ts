// Pure port of the hr.applicant meeting display compute.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant.py (pinned
// 67611077d3ee), _compute_meeting_display :489-510.
// calendar.event rows and context_today stay in the caller: the meeting start
// datetimes and today's date are inputs. The labels are Odoo's English source
// strings (translations are not ported).

import type { CalendarDate } from '@odoo/addon-resource';
import { utcDayOf } from '@odoo/addon-resource';

export const NO_MEETING = 'No Meeting';
export const ONE_MEETING = '1 Meeting';
export const NEXT_MEETING = 'Next Meeting';
export const LAST_MEETING = 'Last Meeting';

export interface MeetingDisplayValues {
  /** `meeting_ids.start`; empty when there is no meeting. */
  readonly meetingStarts: readonly Date[];
  /** `fields.Date.context_today(self)`. */
  readonly today: CalendarDate;
}

export interface MeetingDisplay {
  readonly text: string;
  /** Odoo sets `''` on the Date field, which the ORM stores as False. */
  readonly date: CalendarDate | null;
}

/**
 * `_compute_meeting_display` (:489-510): the next meeting day when the
 * earliest meeting is today or later, else the last meeting day; the label is
 * the single-meeting label, or next/last depending on that day.
 */
export function computeMeetingDisplay(values: MeetingDisplayValues): MeetingDisplay {
  if (values.meetingStarts.length === 0) {
    return { text: NO_MEETING, date: null };
  }

  const dates = values.meetingStarts.map(utcDayOf);
  let minDate = dates[0];
  let maxDate = dates[0];
  for (const date of dates) {
    if (date < minDate) minDate = date;
    if (date > maxDate) maxDate = date;
  }
  const date = minDate >= values.today ? minDate : maxDate;
  const text =
    dates.length === 1 ? ONE_MEETING : date >= values.today ? NEXT_MEETING : LAST_MEETING;
  return { text, date };
}
