// _evaluate_period: compare the time worked in a period with the threshold.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:953-1099
// (pinned 67611077d3ee).

import { Intervals } from '@odoo/addon-resource';

import { addHours, hoursBetween, secondsBetween } from './datetime';
import { floatCompareAtDigits } from './float-utils';
import { dummyIntervals, sumIntervals, trimHoursFromEnd, trimHoursFromStart } from './interval-ops';
import type { PeriodSource, RecordInterval, SourceRuleInterval, TimeRule } from './rule-types';

export interface EvaluatePeriodInput {
  readonly rule: TimeRule;
  /** Period start, naive local. */
  readonly start: Date;
  /** Period end, naive local. */
  readonly stop: Date;
  readonly recordIntervals: readonly RecordInterval[];
  /** Schedule restricted to the rule window and the period. */
  readonly schedule: Intervals<Date, null>;
  /** `schedule.calendar_id._is_duration_based()`; false without a calendar. */
  readonly scheduleDurationBased?: boolean;
  readonly sources: ReadonlyMap<number, PeriodSource>;
}

export interface EvaluatePeriodResult {
  readonly excess: Map<number, SourceRuleInterval[]>;
  readonly deficit: Map<number, SourceRuleInterval[]>;
}

function lastEndingSource(intervalsBySource: ReadonlyMap<number, Intervals<Date, null>>): number {
  let winner = 0;
  let winnerEnd = Number.NEGATIVE_INFINITY;
  for (const [sourceId, intervals] of intervalsBySource) {
    for (const [, stop] of intervals) {
      if (stop.getTime() > winnerEnd) {
        winnerEnd = stop.getTime();
        winner = sourceId;
      }
    }
  }
  return winner;
}

/**
 * _evaluate_period (:953-1099): expected hours from the schedule or the
 * rule, worked hours from the sources minus their prorated breaks. Exceed
 * returns the excess tail of the sources; less_than returns the schedule
 * gaps attached to the source ending last.
 */
export function evaluatePeriod(input: EvaluatePeriodInput): EvaluatePeriodResult {
  const { rule } = input;
  const periodWindow = dummyIntervals([[input.start, input.stop]]);
  const intervalsBySource = new Map<number, Intervals<Date, null>>();
  for (const record of input.recordIntervals) {
    const sourceIntervals = intervalsBySource.get(record.sourceId) ?? new Intervals<Date, null>();
    intervalsBySource.set(
      record.sourceId,
      sourceIntervals.union(
        dummyIntervals([[record.start, record.end]]).intersection(periodWindow),
      ),
    );
  }

  const expectedDuration = rule.calendarSource
    ? sumIntervals(input.schedule.intersection(periodWindow))
    : rule.expectedHours;

  let totalWorked = new Intervals<Date, null>();
  for (const sourceIntervals of intervalsBySource.values())
    totalWorked = totalWorked.union(sourceIntervals);

  // Prorate each source's break across the fraction of its span in the
  // window; _apply_output then distributes the break over the split records.
  let totalBreak = 0;
  const spanSecondsCache = new Map<number, number>();
  for (const [sourceId, sourceIntervals] of intervalsBySource) {
    const source = input.sources.get(sourceId);
    const breakHours = source?.breakHours ?? 0;
    if (!breakHours || !source) continue;
    const spanSeconds = secondsBetween(source.spanStart, source.spanEnd);
    spanSecondsCache.set(sourceId, spanSeconds);
    if (spanSeconds <= 0) continue;
    for (const [intervalStart, intervalStop] of sourceIntervals) {
      totalBreak += (secondsBetween(intervalStart, intervalStop) / spanSeconds) * breakHours;
    }
  }

  const effectiveWorked = sumIntervals(totalWorked) - totalBreak;
  const excessAmount = effectiveWorked - expectedDuration;

  if (rule.thresholdOperator === 'less_than') {
    const deficitAmount = -excessAmount;
    if (floatCompareAtDigits(deficitAmount, rule.employeeTolerance) !== 1) {
      return { excess: new Map(), deficit: new Map() };
    }
    const lastSource = lastEndingSource(intervalsBySource);
    let gap: (readonly [Date, Date, unknown])[];
    if (rule.calendarSource && input.scheduleDurationBased && totalWorked.length > 0) {
      // Place the deficit after checkout, or before checkin if the day is too short.
      let lastEnd = Number.NEGATIVE_INFINITY;
      let firstStart = Number.POSITIVE_INFINITY;
      for (const [start, stop] of totalWorked) {
        lastEnd = Math.max(lastEnd, stop.getTime());
        firstStart = Math.min(firstStart, start.getTime());
      }
      const afterSlot = dummyIntervals([[new Date(lastEnd), input.stop]]).difference(totalWorked);
      const afterHours = sumIntervals(afterSlot);
      if (afterHours >= deficitAmount) {
        gap = trimHoursFromEnd(afterSlot, afterHours - deficitAmount);
      } else {
        const beforeSlot = dummyIntervals([[input.start, new Date(firstStart)]]).difference(
          totalWorked,
        );
        gap = [...beforeSlot];
        const trim = sumIntervals(beforeSlot) - deficitAmount;
        if (trim > 0) gap = trimHoursFromStart(gap, trim);
      }
    } else if (rule.calendarSource) {
      gap = [...input.schedule.intersection(periodWindow).difference(totalWorked)];
      const extraOutside =
        sumIntervals(totalWorked) -
        sumIntervals(totalWorked.intersection(input.schedule).intersection(periodWindow));
      if (extraOutside > 0) gap = trimHoursFromStart(gap, extraOutside);
      // Append a synthetic trailing interval for breaks.
      if (totalBreak > 0) {
        const absenceHours = gap.reduce(
          (total, [start, stop]) => total + hoursBetween(start, stop),
          0,
        );
        const breakDeficit = deficitAmount - absenceHours;
        if (breakDeficit > 1e-6) {
          gap.push([addHours(input.stop, -breakDeficit), input.stop, null]);
        }
      }
    } else {
      const available = input.schedule.length > 0 ? input.schedule : periodWindow;
      const gapIntervals = available.difference(totalWorked);
      gap = [...gapIntervals];
      const trim = sumIntervals(gapIntervals) - deficitAmount;
      if (trim > 0) gap = trimHoursFromStart(gap, trim);
    }
    return {
      excess: new Map(),
      deficit: new Map([[lastSource, gap.map(([start, stop]) => ({ start, end: stop, rule }))]]),
    };
  }

  if (floatCompareAtDigits(excessAmount, rule.employerTolerance) !== 1) {
    return { excess: new Map(), deficit: new Map() };
  }

  const excessBySource = new Map<number, SourceRuleInterval[]>();
  let remainingExpected = expectedDuration;
  let remainingExcess = excessAmount;
  const sortedSources = [...intervalsBySource.keys()].sort((left, right) => {
    const leftStart = Math.min(
      ...[...intervalsBySource.get(left)!].map(([start]) => start.getTime()),
    );
    const rightStart = Math.min(
      ...[...intervalsBySource.get(right)!].map(([start]) => start.getTime()),
    );
    return leftStart - rightStart;
  });
  for (const sourceId of sortedSources) {
    const breakHours = input.sources.get(sourceId)?.breakHours ?? 0;
    const spanSeconds = spanSecondsCache.get(sourceId) ?? 0;
    for (const [intervalStart, intervalStop] of intervalsBySource.get(sourceId)!) {
      const intervalSeconds = secondsBetween(intervalStart, intervalStop);
      const proratedBreak = spanSeconds > 0 ? (intervalSeconds / spanSeconds) * breakHours : 0;
      const effectiveInterval = intervalSeconds / 3600 - proratedBreak;
      if (effectiveInterval <= remainingExpected) {
        remainingExpected -= effectiveInterval;
        continue;
      }
      const excessDuration = effectiveInterval - remainingExpected;
      const excessStart =
        remainingExpected > 0 ? addHours(intervalStop, -excessDuration) : intervalStart;
      remainingExpected = 0;
      const items = excessBySource.get(sourceId);
      const item = { start: excessStart, end: intervalStop, rule };
      if (items) items.push(item);
      else excessBySource.set(sourceId, [item]);
      remainingExcess -= excessDuration;
      if (remainingExcess <= 0) {
        return { excess: excessBySource, deficit: new Map() };
      }
    }
  }
  return { excess: excessBySource, deficit: new Map() };
}
