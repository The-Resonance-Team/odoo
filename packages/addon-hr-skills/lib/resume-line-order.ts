// The `_order` declarations of hr.resume.line.type and hr.resume.line.
// Source: odoo-old/addons/hr_skills/models/hr_resume_line_type.py:10
//   _order = "sequence"
// and odoo-old/addons/hr_skills/models/hr_resume_line.py:11
//   _order = "line_type_id, date_end desc, date_start desc"
// Odoo turns `_order` into SQL (odoo/orm/models.py:4741-4870
// `_order_to_sql`): a many2one term delegates to the comodel's `_order`, and
// PostgreSQL places NULLs last for ASC and first for DESC unless stated.

import type { CalendarDate } from '@odoo/addon-hr';

/** The hr.resume.line.type fields `_order` reads. */
export interface ResumeLineTypeOrderValues {
  readonly sequence: number;
}

/**
 * `hr.resume.line.type._order = "sequence"` (:10). Equal sequences have no
 * declared tiebreak; the caller keeps its read order.
 */
export function compareResumeLineTypeOrder(
  left: ResumeLineTypeOrderValues,
  right: ResumeLineTypeOrderValues,
): number {
  return left.sequence < right.sequence ? -1 : left.sequence > right.sequence ? 1 : 0;
}

/** The hr.resume.line fields `_order` reads. */
export interface ResumeLineOrderValues {
  /** `line_type_id.sequence`; null when line_type_id is unset. */
  readonly lineTypeSequence: number | null;
  readonly dateEnd: CalendarDate | null;
  readonly dateStart: CalendarDate;
}

/**
 * `hr.resume.line._order = "line_type_id, date_end desc, date_start desc"`
 * (:11), in PostgreSQL order:
 * - line_type_id ascending, NULLs last: an untyped line sorts after typed ones;
 *   the term compares the type's sequence (hr.resume.line.type._order).
 * - date_end descending, NULLs first: an open-ended line sorts before dated ones,
 *   then the later end date.
 * - date_start descending, required: the later start date first.
 */
export function compareResumeLineOrder(
  left: ResumeLineOrderValues,
  right: ResumeLineOrderValues,
): number {
  const typeOrder = compareNullableAscending(left.lineTypeSequence, right.lineTypeSequence);
  if (typeOrder !== 0) return typeOrder;
  const endOrder = compareNullableDescending(left.dateEnd, right.dateEnd);
  if (endOrder !== 0) return endOrder;
  return left.dateStart < right.dateStart ? 1 : left.dateStart > right.dateStart ? -1 : 0;
}

/** ASC with PostgreSQL's default NULLS LAST. */
function compareNullableAscending(left: number | null, right: number | null): number {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return left < right ? -1 : 1;
}

/** DESC with PostgreSQL's default NULLS FIRST. */
function compareNullableDescending(left: CalendarDate | null, right: CalendarDate | null): number {
  if (left === right) return 0;
  if (left === null) return -1;
  if (right === null) return 1;
  return left < right ? 1 : -1;
}
