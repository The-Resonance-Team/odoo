// Pure ports of the hr.applicant day, delay and hire-date computes.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant.py (pinned
// 67611077d3ee)
//   _compute_day         :455-469
//   _compute_delay       :471-477
//   _compute_date_closed :620-626
// Datetimes are naive UTC Dates, the repo convention.

const MS_PER_DAY = 24 * 3600 * 1000;

export interface DayValues {
  /** `create_date`; a stored record always has one. */
  readonly createDate: Date;
  readonly dateOpen: Date | null;
  readonly dateClosed: Date | null;
}

export interface DayResult {
  readonly dayOpen: number | null;
  readonly dayClose: number | null;
}

/**
 * `_compute_day` (:455-469): days from creation to assignment and to
 * closing, each null when its date is unset.
 */
export function computeDay(values: DayValues): DayResult {
  return {
    dayOpen: values.dateOpen
      ? (values.dateOpen.getTime() - values.createDate.getTime()) / MS_PER_DAY
      : null,
    dayClose: values.dateClosed
      ? (values.dateClosed.getTime() - values.createDate.getTime()) / MS_PER_DAY
      : null,
  };
}

export interface DelayValues {
  readonly dateOpen: Date | null;
  /** The stored `day_open`. */
  readonly dayOpen: number | null;
  /** The stored `day_close`. */
  readonly dayClose: number | null;
}

/**
 * `_compute_delay` (:471-477): close minus open days, only when the
 * applicant was assigned and has a non-zero close day. Odoo's `False`
 * day_close is falsy, so an application closed the day it was created yields
 * no delay; a missing day_open behaves as 0 in Python's arithmetic.
 */
export function computeDelay(values: DelayValues): number | null {
  if (values.dateOpen && values.dayClose) {
    return values.dayClose - (values.dayOpen ?? 0);
  }
  return null;
}

export interface DateClosedValues {
  /** `stage_id.hired_stage`; false without a stage.
   * Odoo reads the attribute of an empty recordset as false.
   */
  readonly stageHired: boolean;
  readonly dateClosed: Date | null;
  /** `fields.Datetime.now()`. */
  readonly now: Date;
}

/**
 * `_compute_date_closed` (:620-626): entering a hired stage stamps the hire
 * date once, and leaving it clears the date. The two `if`s are independent in
 * Odoo, but the second only fires when the stage is not hired.
 */
export function computeDateClosed(values: DateClosedValues): Date | null {
  let dateClosed = values.dateClosed;
  if (values.stageHired && !dateClosed) dateClosed = values.now;
  if (!values.stageHired) dateClosed = null;
  return dateClosed;
}
