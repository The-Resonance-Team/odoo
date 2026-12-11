// Pure ports of the hr_skills_slides extension of hr.resume.line.
// Source: odoo-old/addons/hr_skills_slides/models/hr_resume_line.py
//   _compute_duration    :21-24
//   _onchange_channel_id :26-29
//   _compute_channel_id  :31-35
//   _compute_color       :37-41
// The stored fields, the related `course_url` (:14) and the selection value
// (:16-19) are ORM storage and stay out of scope. No Odoo unit test asserts
// these computes; the cases derive from the source.

import { computeResumeLineColor } from '@odoo/addon-hr-skills';

/**
 * `_compute_duration` (:21-24): the line duration is the channel's
 * `total_time` (a Float). The Integer field converts it with
 * `int(value or 0)` (odoo/orm/fields_numeric.py:35-39), truncating toward
 * zero; Python has no negative zero.
 */
export function computeResumeLineDuration(totalTime: number): number {
  const truncated = Math.trunc(totalTime);
  return truncated === 0 ? 0 : truncated;
}

/**
 * `_onchange_channel_id` (:26-29): an unnamed line takes the channel name; a
 * named line or no channel keeps it. `channelName` null means no channel is
 * selected, and null is Odoo's False Char.
 */
export function computeResumeLineNameFromChannel(
  name: string | null,
  channelName: string | null,
): string | null {
  if (name || channelName === null) return name;
  return channelName;
}

/**
 * `_compute_channel_id` (:31-35): the compute only assigns `channel_id` on a
 * line that is not an elearning course, so an elearning line keeps its value.
 * The ORM fallback for an unassigned stored compute is discussed in the
 * ledger.
 */
export function computeResumeLineChannelId(
  courseType: string,
  channelId: bigint | null,
): bigint | null {
  return courseType === 'elearning' ? channelId : null;
}

/**
 * `_compute_color` (:37-41): the hr_skills compute runs first (:38, an
 * external course line is grey), then an elearning course line is
 * `#00a5b7`. Other course types keep their value.
 */
export function computeResumeLineCourseColor(courseType: string, color: string): string {
  const base = computeResumeLineColor(courseType, color);
  return courseType === 'elearning' ? '#00a5b7' : base;
}
