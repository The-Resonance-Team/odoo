// Pure port of the hr_skills_event extension of hr.resume.line.
// Source: odoo-old/addons/hr_skills_event/models/hr_resume_line.py (pinned
// 67611077d3ee):
//   event_id field     :9-14
//   course_type field  :15-18
//   _onchange_event_id :20-23
//   _compute_event_id  :25-29
//   _compute_color     :31-35
// The stored fields, the event_id domain/context and the onchange transport
// stay in the caller.

import { computeResumeLineColor } from '@odoo/addon-hr-skills';

/** The added `course_type` key (:16). */
export const ONSITE_COURSE_TYPE = 'onsite';

/** The `selection_add` fragment (:15-18): onsite courses are "Onsite". */
export const ONSITE_COURSE_TYPE_SELECTION = { [ONSITE_COURSE_TYPE]: 'Onsite' } as const;

/** The onsite resume line color (:34-35). */
export const ONSITE_RESUME_LINE_COLOR = '#714a66';

/**
 * `_onchange_event_id` (:20-23): an unnamed line takes the event name; a
 * named line, or no event, keeps it. null is Odoo's empty Char/False.
 */
export function computeResumeLineNameFromEvent(
  name: string | null,
  eventName: string | null,
): string | null {
  if (name || eventName === null) {
    return name;
  }
  return eventName;
}

/**
 * `_compute_event_id` (:25-29): only a non-onsite line is assigned an empty
 * event; an onsite line is left untouched. The ORM fallback for an unassigned
 * stored compute is discussed in the ledger.
 */
export function computeResumeLineEventId(
  courseType: string,
  eventId: bigint | null,
): bigint | null {
  return courseType === ONSITE_COURSE_TYPE ? eventId : null;
}

/**
 * `_compute_color` (:31-35): the hr_skills compute runs first (:32), then an
 * onsite course line is #714a66. Other course types keep the hr_skills value.
 */
export function computeResumeLineEventColor(courseType: string, color: string): string {
  const base = computeResumeLineColor(courseType, color);
  return courseType === ONSITE_COURSE_TYPE ? ONSITE_RESUME_LINE_COLOR : base;
}
