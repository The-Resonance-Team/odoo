// Pure parts of Odoo 20 hr.resume.line.
// Source: odoo-old/addons/hr_skills/models/hr_resume_line.py (pinned
// 67611077d3ee):
//   _date_check           :38-41
//   _onchange_external_url :43-48
//   _compute_external_url :50-54
//   _compute_color        :56-60
// Recordsets, storage and the onchange transport stay in the caller.

import type { CalendarDate } from '@odoo/addon-hr';

/**
 * `_date_check` (:38-41): the SQL check
 * `date_start <= date_end OR date_end IS NULL`. Odoo lets the database raise;
 * the port returns the constraint message (or null) for the caller.
 */
export function checkResumeLineDates(
  dateStart: CalendarDate,
  dateEnd: CalendarDate | null,
): string | null {
  return dateEnd !== null && dateStart > dateEnd
    ? 'The start date must be anterior to the end date.'
    : null;
}

/**
 * `_onchange_external_url` (:43-48): an unnamed line takes its name from the
 * external URL: the fourth group of
 * `((https|http):\/\/)?(www\.)?(.*)\.`, capitalized (first character upper,
 * the rest lower, like Python's str.capitalize). A named line, no URL or no
 * match keeps the name. `name` null is Odoo's empty Char.
 */
export function computeResumeLineName(
  name: string | null,
  externalUrl: string | null,
): string | null {
  if (name || !externalUrl) return name;
  const match = /((https|http):\/\/)?(www\.)?(.*)\./.exec(externalUrl);
  if (!match) return name;
  const websiteName = match[4] ?? '';
  return websiteName.charAt(0).toUpperCase() + websiteName.slice(1).toLowerCase();
}

/**
 * `_compute_external_url` (:50-54): only an `external` course keeps its URL;
 * every other course type clears it. The stored current value is an input.
 */
export function computeExternalUrl(courseType: string, externalUrl: string): string {
  return courseType === 'external' ? externalUrl : '';
}

/**
 * `_compute_color` (:56-60): an `external` course line is grey
 * (`#a2a2a2`); other lines keep their value (the field default is
 * `#000000`). hr_skills_event and hr_skills_slides extend the compute for
 * their course types; those extensions are outside this slice.
 */
export function computeResumeLineColor(courseType: string, color: string): string {
  return courseType === 'external' ? '#a2a2a2' : color;
}
