// Pure ports of crm.lead date computes.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _compute_date_open              :345-349
//   _compute_date_last_stage_update :351-355
//   _compute_day_open               :357-366
//   _compute_day_close              :368-377
// `env.cr.now()` is a plain Date supplied by the caller. These are Datetime
// fields, so instants (Date) are used rather than calendar dates.

const MILLISECONDS_PER_DAY = 86_400_000;

export interface DateOpenInput {
  readonly dateOpen: Date | null;
  readonly userId: number | null;
  /** `env.cr.now()`. */
  readonly now: Date;
}

/**
 * `_compute_date_open` (crm_lead.py:345-349): an assigned lead without an
 * open date gets the transaction time; an unassigned lead keeps it empty.
 */
export function computeDateOpen(input: DateOpenInput): Date | null {
  if (!input.dateOpen && input.userId) {
    return input.now;
  }
  return input.dateOpen;
}

export interface DateLastStageUpdateInput {
  readonly dateLastStageUpdate: Date | null;
  /** `env.cr.now()`. */
  readonly now: Date;
}

/**
 * `_compute_date_last_stage_update` (crm_lead.py:351-355): an unset last
 * stage update gets the transaction time; a set one is kept.
 */
export function computeDateLastStageUpdate(input: DateLastStageUpdateInput): Date | null {
  return input.dateLastStageUpdate ?? input.now;
}

export interface DayIntervalInput {
  readonly createDate: Date | null;
  readonly endDate: Date | null;
}

/**
 * Python `timedelta.days` is the floored whole-day count, so a negative
 * interval shorter than a day still counts as one day; the computes take its
 * absolute value. JavaScript's truncating division would differ.
 */
function absoluteWholeDays(start: Date, end: Date): number {
  return Math.abs(Math.floor((end.getTime() - start.getTime()) / MILLISECONDS_PER_DAY));
}

/**
 * `_compute_day_open` (crm_lead.py:357-366): days between creation and
 * assignment. `create_date` is truncated to the second
 * (`replace(microsecond=0)`), `date_open` is not.
 */
export function computeDayOpen(input: DayIntervalInput): number | null {
  if (!input.createDate || !input.endDate) {
    return null;
  }
  const createDate = new Date(Math.floor(input.createDate.getTime() / 1000) * 1000);
  return absoluteWholeDays(createDate, input.endDate);
}

/**
 * `_compute_day_close` (crm_lead.py:368-377): days between creation and
 * closing, both read as-is.
 */
export function computeDayClose(input: DayIntervalInput): number | null {
  if (!input.createDate || !input.endDate) {
    return null;
  }
  return absoluteWholeDays(input.createDate, input.endDate);
}
