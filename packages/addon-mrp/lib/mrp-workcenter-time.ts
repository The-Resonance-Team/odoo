// Pure ports of Odoo 20 workcenter productivity durations.
// Source: odoo-old/addons/mrp/models/mrp_workcenter.py:498-511,554-560,583-592.
// Calendar working hours and the date filters are the caller's inputs.

import { floatRound } from '@odoo/addon-uom';

export interface ProductivityLossInput {
  readonly lossType: string;
  /** Elapsed minutes between date_start and date_stop. */
  readonly elapsedMinutes: number;
  /**
   * workcenter._get_work_days_data_batch(...).hours between the dates, or
   * null when the workcenter has no resource calendar.
   */
  readonly calendarWorkHours: number | null;
}

/**
 * _convert_to_duration (mrp_workcenter.py:498-511): the longest duration of
 * the losses, in minutes: calendar working hours for non-productive losses on
 * a workcenter with a calendar, elapsed time otherwise, rounded to 2 digits.
 * Odoo uses Python's round(); HALF-EVEN float rounding is the closest port.
 */
export function convertToDuration(losses: readonly ProductivityLossInput[]): number {
  let duration = 0;
  for (const loss of losses) {
    const usesCalendar =
      loss.lossType !== 'productive' &&
      loss.lossType !== 'performance' &&
      loss.calendarWorkHours !== null;
    duration = Math.max(
      duration,
      usesCalendar ? (loss.calendarWorkHours ?? 0) * 60 : loss.elapsedMinutes,
    );
  }
  return floatRound(duration, { precisionDigits: 2, roundingMethod: 'HALF-EVEN' });
}

export interface ProductivityDurationInput {
  readonly dateStart: Date | null;
  readonly dateEnd: Date | null;
  readonly losses: readonly ProductivityLossInput[];
}

/**
 * _compute_duration (mrp_workcenter.py:554-560): without both dates the
 * duration is 0; otherwise the losses convert the date range. Odoo strips
 * microseconds from both dates, so milliseconds are truncated here too.
 */
export function computeProductivityDuration(input: ProductivityDurationInput): number {
  if (input.dateStart === null || input.dateEnd === null) return 0;
  const start = Math.floor(input.dateStart.getTime() / 1000) * 1000;
  const end = Math.floor(input.dateEnd.getTime() / 1000) * 1000;
  const elapsedMinutes = (end - start) / 60000;
  return convertToDuration(input.losses.map((loss) => ({ ...loss, elapsedMinutes })));
}

export interface TimeLogUser {
  readonly userId: bigint | null;
  readonly dateEnd: Date | null;
}

/**
 * _check_open_time_ids (mrp_workcenter.py:583-592): a workorder cannot be
 * started twice by the same user. Returns the user ids with more than one open
 * log, in first-seen order; the caller raises ValidationError for each
 * workorder.
 */
export function findDuplicateOpenTimeLogUserIds(
  timeLogs: readonly TimeLogUser[],
): (bigint | null)[] {
  const openCountByUser = new Map<bigint | null, number>();
  for (const log of timeLogs) {
    if (log.dateEnd !== null) continue;
    openCountByUser.set(log.userId, (openCountByUser.get(log.userId) ?? 0) + 1);
  }
  return [...openCountByUser].filter(([, count]) => count > 1).map(([userId]) => userId);
}
