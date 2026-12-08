// Pure ports of Odoo 20 mrp.production date computes.
// Source: odoo-old/addons/mrp/models/mrp_production.py
//   _compute_date_deadline            :497-501
//   _compute_date_finished            :819-828
//   _calculate_expected_finished_date :830-849
//   _should_postpone_date_finished    :1559-1561
//
// Datetimes are Date instants on Odoo's naive-UTC timeline. The workcenter
// availability lookup (_get_first_available_slot in mrp_workcenter.py: resource
// calendar attendance and leaves) is not ported; calculateExpectedFinishedDate
// takes it as a resolver callback.

export interface DateDeadlineInput {
  /** The current date_deadline, kept when no finished move has one. */
  readonly dateDeadline: Date | null;
  /** move_finished_ids.date_deadline; null when a move has none. */
  readonly finishedMoveDeadlines: readonly (Date | null)[];
}

/**
 * _compute_date_deadline (mrp_production.py:497-501): the earliest deadline of
 * the finished moves, if any has one; otherwise the deadline is unchanged.
 */
export function computeDateDeadline(input: DateDeadlineInput): Date | null {
  const times = input.finishedMoveDeadlines
    .filter((deadline): deadline is Date => deadline !== null)
    .map((deadline) => deadline.getTime());
  if (times.length === 0) return input.dateDeadline;
  return new Date(Math.min(...times));
}

export interface WorkorderDuration {
  /** workorder.workcenter_id id. */
  readonly workcenterId: bigint;
  /** workorder.duration_expected, in minutes. */
  readonly durationExpected: number;
}

export interface AvailableSlot {
  readonly from: Date;
  readonly to: Date;
}

/**
 * mrp.workcenter._get_first_available_slot(date_start, duration) resolved to a
 * slot, or null for Odoo's False. The calendar and leave lookup itself is not
 * ported.
 */
export type FirstAvailableSlotResolver = (
  workcenterId: bigint,
  from: Date,
  duration: number,
) => AvailableSlot | null;

export interface DateFinishedInput {
  /** production.date_start; the compute skips a record without one. */
  readonly dateStart: Date | null;
  readonly isPlanned: boolean;
  readonly state: string;
  /** bom_id.produce_delay, in days. */
  readonly produceDelayDays: number;
  /** production.workorder_ids, in record order. */
  readonly workorders: readonly WorkorderDuration[];
  /** The unported workcenter availability lookup. */
  readonly getFirstAvailableSlot?: FirstAvailableSlotResolver;
  /** The current date_finished, kept when the compute skips the record. */
  readonly dateFinished: Date | null;
}

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * _compute_date_finished (mrp_production.py:819-828): an unplanned,
 * unfinished production with a start date finishes after the BoM's
 * produce_delay. When that delay is zero the date would equal date_start, so
 * the workorder plan is used instead: the expected finished date from
 * _calculate_expected_finished_date, or the sum of the workorder durations
 * (60 minutes when there are none).
 */
export function computeDateFinished(input: DateFinishedInput): Date | null {
  if (!input.dateStart || input.isPlanned || input.state === 'done') return input.dateFinished;

  let dateFinished = new Date(input.dateStart.getTime() + input.produceDelayDays * DAY_MS);
  const shouldPostpone = dateFinished.getTime() === input.dateStart.getTime();
  if (shouldPostpone) {
    const expected = calculateExpectedFinishedDate(
      dateFinished,
      input.workorders,
      input.getFirstAvailableSlot,
    );
    if (expected) {
      dateFinished = expected;
    } else {
      const duration =
        input.workorders.reduce((sum, workorder) => sum + workorder.durationExpected, 0) || 60;
      dateFinished = new Date(dateFinished.getTime() + duration * MINUTE_MS);
    }
  }
  return dateFinished;
}

/**
 * _calculate_expected_finished_date (mrp_production.py:830-849): schedule the
 * workorders in order against workcenter availability. Each workorder starts
 * when its workcenter is free, and the production finishes at the latest
 * workcenter finish. Without workorders, or when a slot cannot be resolved,
 * Odoo returns False (null here).
 */
export function calculateExpectedFinishedDate(
  dateStart: Date,
  workorders: readonly WorkorderDuration[],
  getFirstAvailableSlot?: FirstAvailableSlotResolver,
): Date | null {
  if (workorders.length === 0) return null;

  const finishedByWorkcenter = new Map<bigint, Date>();
  for (const workorder of workorders) {
    const optimalStart = finishedByWorkcenter.get(workorder.workcenterId) ?? dateStart;
    const slot = getFirstAvailableSlot
      ? getFirstAvailableSlot(workorder.workcenterId, optimalStart, workorder.durationExpected)
      : null;
    if (!slot) return null;
    finishedByWorkcenter.set(workorder.workcenterId, slot.to);
  }
  return new Date(Math.max(...[...finishedByWorkcenter.values()].map((date) => date.getTime())));
}
