// Pure ports of crm.lead date computes.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _compute_date_open              :345-349
//   _compute_date_last_stage_update :351-355
//   _compute_day_open               :357-366
//   _compute_day_close              :368-377
// `env.cr.now()` is a plain Date supplied by the caller. These are Datetime
// fields, so instants (Date) are used rather than calendar dates.

import { computeWonProbabilityValues, type WonProbabilityValues } from './won';

const MILLISECONDS_PER_DAY = 86_400_000;

export interface DateOpenInput {
  readonly dateOpen: Date | null;
  readonly userId: bigint | null;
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

export interface StageChangeInput {
  /** `stage_id` of every lead being written. */
  readonly currentStageIds: readonly (bigint | null)[];
  /** `vals['stage_id']`; undefined when the stage is not written. */
  readonly newStageId: bigint | null | undefined;
  /** `is_won` of the stage being written (ignored for a reset). */
  readonly newStageIsWon: boolean;
  readonly now: Date;
}

export interface StageWonValues extends WonProbabilityValues {
  readonly active: true;
}

export interface StageChangeResult {
  readonly stageUpdated: boolean;
  readonly stageIsWon: boolean;
  /** `date_last_stage_update` to write when the stage changed. */
  readonly dateLastStageUpdate?: Date;
  /** Values Odoo forces when the new stage is won. */
  readonly wonValues?: StageWonValues;
}

function wonStageValues(): StageWonValues {
  return { active: true, ...computeWonProbabilityValues() };
}

/**
 * write's stage block (crm_lead.py:764-784): a real stage change stamps
 * `date_last_stage_update`; a won stage also forces active and probability 100.
 */
export function computeStageChange(input: StageChangeInput): StageChangeResult {
  if (input.newStageId === undefined) return { stageUpdated: false, stageIsWon: false };
  const stageUpdated = input.currentStageIds.some((stageId) => stageId !== input.newStageId);
  if (!stageUpdated) return { stageUpdated: false, stageIsWon: false };
  if (!input.newStageId || !input.newStageIsWon) {
    return { stageUpdated: true, stageIsWon: false, dateLastStageUpdate: input.now };
  }
  return {
    stageUpdated: true,
    stageIsWon: true,
    dateLastStageUpdate: input.now,
    wonValues: wonStageValues(),
  };
}

export interface LeadWriteValues {
  readonly probability?: number | null;
  readonly active?: boolean | null;
}

export interface DateClosedUpdateInput {
  readonly values: LeadWriteValues;
  readonly stageUpdated: boolean;
  readonly stageIsWon: boolean;
  readonly now: Date;
}

/**
 * write's date_closed decision (crm_lead.py:786-792). Returns the value to
 * write: a Date, null to clear it, or undefined to leave it unchanged.
 */
export function computeDateClosedUpdate(input: DateClosedUpdateInput): Date | null | undefined {
  const probability = input.values.probability ?? 0;
  const active = input.values.active === undefined ? true : input.values.active;
  if (probability >= 100 || !active) return input.now;
  if (probability > 0) return null;
  if (input.stageUpdated && !input.stageIsWon && input.values.probability === undefined) {
    return null;
  }
  return undefined;
}

export interface CreateDateClosedInput {
  readonly dateClosed: Date | null;
  readonly stageIsWon: boolean;
  readonly now: Date;
}

/** create's date_closed handling (crm_lead.py:735-737): a lead created won closes now. */
export function computeCreateDateClosed(input: CreateDateClosedInput): Date | null {
  if (!input.dateClosed && input.stageIsWon) return input.now;
  return input.dateClosed;
}
