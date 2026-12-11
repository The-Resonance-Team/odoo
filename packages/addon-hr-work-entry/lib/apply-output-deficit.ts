// The deficit half of _apply_output's planning.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:732-776
// (pinned 67611077d3ee).

import { addDays, addHours, combineDayAndTime, floatToTime, hoursBetween, toUtc } from './datetime';
import { dummyIntervals } from './interval-ops';
import { rulePeriodKey } from './periods';
import {
  rulePp,
  type AllocationRow,
  type ApplyOutputInput,
  type SourceRuleInterval,
  type TimeRule,
} from './rule-types';

function lowestSequenceRule(intervals: readonly SourceRuleInterval[]): TimeRule {
  let winner = intervals[0].rule;
  for (const interval of intervals) {
    if (interval.rule.sequence < winner.sequence) winner = interval.rule;
  }
  return winner;
}

/**
 * :732-776 of _apply_output: per source and period keep the lowest-sequence
 * rule, then place the missing hours in the free slots after the deficit
 * start, minus what earlier runs created.
 */
export function planDeficitOutput(
  input: ApplyOutputInput,
  createVals: Record<string, unknown>[],
  deficitAlloc: AllocationRow[],
  allSourceIds: Set<number>,
): void {
  for (const [employeeId, bySource] of input.deficit) {
    const timeZone = input.employeeTimeZones.get(employeeId) ?? 'UTC';
    for (const [sourceId, intervals] of bySource) {
      allSourceIds.add(sourceId);
      const source = input.sources.get(sourceId);
      if (!source) continue;
      const byPeriod = new Map<number, SourceRuleInterval[]>();
      for (const interval of intervals) {
        if (interval.end.getTime() <= interval.start.getTime()) continue;
        const period = interval.rule.quantityPeriod === 'week' ? 'week' : 'day';
        const key = rulePeriodKey(interval.start, period, interval.rule.weekStart);
        const group = byPeriod.get(key.getTime());
        if (group) group.push(interval);
        else byPeriod.set(key.getTime(), [interval]);
      }
      for (const [periodKeyTime, periodIntervals] of byPeriod) {
        const winningRule = lowestSequenceRule(periodIntervals);
        const periodEnd = toUtc(
          combineDayAndTime(addDays(new Date(periodKeyTime), 1), floatToTime(0)),
          timeZone,
        );
        for (const interval of periodIntervals) {
          if (interval.rule.id !== winningRule.id) continue;
          const deficitHours = hoursBetween(interval.start, interval.end);
          if (interval.rule.workEntryTypeId == null) {
            deficitAlloc.push({
              employeeId,
              ruleId: interval.rule.id,
              hours: deficitHours,
              sourceId,
              logSource: { kind: 'source', id: sourceId },
            });
            continue;
          }
          const pp = rulePp(interval.rule);
          const deficitStart = toUtc(interval.start, timeZone);
          const occupied = source.getDeficitOccupied(employeeId, deficitStart, periodEnd);
          const alreadyCovered = source.getDeficitAlreadyCovered(
            interval.rule,
            deficitStart,
            periodEnd,
          );
          let remaining = Math.max(0, deficitHours - alreadyCovered);
          const freeSlots = dummyIntervals([[deficitStart, periodEnd]]).difference(occupied);
          for (const [slotStart, slotStop] of freeSlots) {
            if (remaining <= 1e-6) break;
            let slotEnd = slotStop;
            let slotHours = hoursBetween(slotStart, slotEnd);
            if (slotHours > remaining) {
              slotEnd = addHours(slotStart, remaining);
              slotHours = remaining;
            }
            const createIndex = createVals.length;
            createVals.push(source.getOutputVals(interval.rule, slotStart, slotEnd, pp));
            deficitAlloc.push({
              employeeId,
              ruleId: interval.rule.id,
              hours: slotHours,
              sourceId,
              logSource: { kind: 'created', index: createIndex },
            });
            remaining -= slotHours;
          }
        }
      }
    }
  }
}
