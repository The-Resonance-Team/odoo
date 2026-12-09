// Pure ports of mail.activity.type fields and computes.
// Source: odoo-old/addons/mail/models/mail_activity_type.py
//   _onchange_res_model        :90-92
//   _compute_initial_res_model :94-96
//   _compute_delay_label       :99-104
//   _get_date_deadline         :153-161
// The write, archive and unlink master-data protections are ORM/DML and are
// not ported.

import { addDays, addMonths, type CalendarDate } from './calendar-date';

export type DelayUnit = 'days' | 'weeks' | 'months';
export type DelayFrom = 'current_date' | 'previous_activity';

export interface DelayLabelInput {
  readonly delayCount: number;
  readonly delayUnit: DelayUnit;
  /** `_description_selection` label for delayUnit; defaults to the English value. */
  readonly delayUnitLabel?: string;
}

/** `_compute_delay_label` (mail_activity_type.py:99-104): '<count> <unit>'. */
export function computeDelayLabel(input: DelayLabelInput): string {
  return `${input.delayCount} ${input.delayUnitLabel ?? input.delayUnit}`;
}

export interface ActivityTypeDeadlineInput {
  readonly delayFrom: DelayFrom;
  readonly delayUnit: DelayUnit;
  readonly delayCount: number;
  /** `activity_previous_deadline` context value; null or unset when absent. */
  readonly previousDeadline?: CalendarDate | null;
  /** `fields.Date.context_today(activity_type)`. */
  readonly today: CalendarDate;
}

/** date + relativedelta(**{unit: count}) for the three delay units. */
function addDelay(base: CalendarDate, unit: DelayUnit, count: number): CalendarDate {
  if (unit === 'days') {
    return addDays(base, count);
  }
  if (unit === 'weeks') {
    return addDays(base, count * 7);
  }
  return addMonths(base, count);
}

/**
 * `_get_date_deadline` (mail_activity_type.py:153-161): the base date is the
 * previous activity deadline for `delay_from = 'previous_activity'` when the
 * context provides one, otherwise today; the delay is added in its unit.
 */
export function getDateDeadline(input: ActivityTypeDeadlineInput): CalendarDate {
  const base =
    input.delayFrom === 'previous_activity' && input.previousDeadline
      ? input.previousDeadline
      : input.today;
  return addDelay(base, input.delayUnit, input.delayCount);
}

/**
 * `_compute_initial_res_model` (mail_activity_type.py:94-96): the initial
 * model is the current one, kept for the onchange comparison.
 */
export function computeInitialResModel(resModel: string | null): string | null {
  return resModel;
}

/**
 * `_onchange_res_model` (mail_activity_type.py:90-92), the model-change flag:
 * true only when an initial model exists and differs from the new one. The
 * mail-template filtering in the same onchange is out of scope.
 */
export function computeResModelChange(
  initialResModel: string | null,
  resModel: string | null,
): boolean {
  return Boolean(initialResModel) && initialResModel !== resModel;
}
