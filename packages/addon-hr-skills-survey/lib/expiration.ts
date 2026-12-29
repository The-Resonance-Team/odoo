// Pure part of the hr_skills_survey extension of hr.resume.line.
// Source: odoo-old/addons/hr_skills_survey/models/hr_resume_line.py
//   expiration_status :13-16
//   _compute_expiration_status :18-27
// No Odoo test asserts this compute; data/hr_resume_demo.xml labels one line
// valid, one expiring and one expired. The stored column is storage, not
// behavior.

import type { CalendarDate } from '@odoo/addon-hr';

import { addMonths } from './dates';

export type ExpirationStatus = 'expired' | 'expiring' | 'valid';

/** The `expiration_status` selection (:13-16), in Odoo's declaration order. */
export const EXPIRATION_STATUS_SELECTION = {
  expired: 'Expired',
  expiring: 'Expiring',
  valid: 'Valid',
} as const;

/** `relativedelta(months=-3)`: the window that turns a valid line expiring (:26). */
export const EXPIRATION_WARNING_MONTHS = 3;

/**
 * `_compute_expiration_status` (:18-27): the default (also the empty
 * date_end) is 'valid'; an end date today or earlier is 'expired'; one whose
 * three-months-earlier date is today or earlier is 'expiring'. `today` is
 * `fields.Date.context_today(self)`, the user's timezone date.
 */
export function computeExpirationStatus(
  dateEnd: CalendarDate | null,
  today: CalendarDate,
): ExpirationStatus {
  if (dateEnd === null) return 'valid';
  if (dateEnd <= today) return 'expired';
  if (addMonths(dateEnd, -EXPIRATION_WARNING_MONTHS) <= today) return 'expiring';
  return 'valid';
}
