// Pure part of the hr_skills_survey extension of survey.survey.
// Source: odoo-old/addons/hr_skills_survey/models/survey_survey.py:9-12
// (the certification_validity_months field). The column is storage; its
// default and the month arithmetic it documents are ported here.

import type { CalendarDate } from '@odoo/addon-hr';

import { addMonths } from './dates';

/**
 * The effective default of `certification_validity_months`: an Integer
 * without a default reads as 0, "certifications that never expire" (:11-12).
 */
export const CERTIFICATION_VALIDITY_MONTHS_DEFAULT = 0;

/**
 * The `date_end` of a certification resume line
 * (survey_user.py:52,57): `date_start + relativedelta(months=validity)` for
 * a truthy validity, False (null) for 0. A negative validity shifts back.
 */
export function computeCertificationDateEnd(
  dateStart: CalendarDate,
  validityMonths: number,
): CalendarDate | null {
  return validityMonths ? addMonths(dateStart, validityMonths) : null;
}
