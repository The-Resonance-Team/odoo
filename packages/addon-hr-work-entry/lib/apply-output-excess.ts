// The excess half of _apply_output's planning: reclassify the source in
// place or cut it, create output and remainder records, prorate breaks.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:778-937
// (pinned 67611077d3ee).

import {
  addDays,
  hoursBetween,
  isEndOfDay,
  secondsBetween,
  startOfDay,
  toLocal,
  toUtc,
  utcSecondsBetween,
} from './datetime';
import { dummyIntervals } from './interval-ops';
import { resolveOutputIntervals } from './output-resolve';
import type { ResolvedOutputInterval } from './output-resolve';
import { minimumDate, sameSet } from './apply-output-shared';
import type { AllocationRow, ApplyOutputInput, SourceWrite } from './types';
import { ruleAnnotationVals } from './types';

function poolSeconds(
  intervals: readonly { start: Date; end: Date; wet: number | null; pp: ReadonlySet<number> }[],
  sourceWet: number | null,
  sourcePp: ReadonlySet<number>,
  timeZone: string,
): number {
  let total = 0;
  for (const interval of intervals) {
    if (interval.wet !== sourceWet || !sameSet(interval.pp, sourcePp)) continue;
    total += utcSecondsBetween(interval.start, interval.end, timeZone);
  }
  return total;
}

/**
 * :778-937 of _apply_output: for each excess source, credit displaced rules,
 * resolve the output intervals, and plan the source write, the remainder and
 * output records with their prorated breaks.
 */
export function planExcessOutput(
  input: ApplyOutputInput,
  createVals: Record<string, unknown>[],
  excessAlloc: AllocationRow[],
  sourceWrites: SourceWrite[],
  allSourceIds: Set<number>,
): void {
  for (const [employeeId, bySource] of input.excess) {
    const timeZone = input.employeeTimeZones.get(employeeId) ?? 'UTC';
    for (const [sourceId, intervals] of bySource) {
      allSourceIds.add(sourceId);
      const source = input.sources.get(sourceId);
      if (!source) continue;

      for (const interval of intervals) {
        if (interval.end.getTime() <= interval.start.getTime()) continue;
        const hours = hoursBetween(interval.start, interval.end);
        for (const displaced of interval.acc) {
          excessAlloc.push({
            employeeId,
            ruleId: displaced.id,
            hours,
            sourceId,
            logSource: { kind: 'source', id: sourceId },
          });
        }
      }

      const outputIntervals = resolveOutputIntervals(intervals);
      if (outputIntervals.length === 0) continue;

      // Premium-pay-only rules: no output type, so the source keeps its type.
      if (outputIntervals.every((interval) => interval.rule.workEntryTypeId == null)) {
        const allPp = new Set<number>();
        for (const interval of outputIntervals) {
          for (const pp of interval.pp) allPp.add(pp);
        }
        const extraVals: Record<string, unknown> = {};
        const seen = new Set<number>();
        for (const interval of outputIntervals) {
          if (seen.has(interval.rule.id)) continue;
          seen.add(interval.rule.id);
          Object.assign(extraVals, ruleAnnotationVals(interval.rule, allPp));
        }
        if (Object.keys(extraVals).length > 0) {
          sourceWrites.push({ sourceId, values: extraVals });
        }
        for (const interval of outputIntervals) {
          excessAlloc.push({
            employeeId,
            ruleId: interval.rule.id,
            hours: hoursBetween(interval.start, interval.end),
            sourceId,
            logSource: { kind: 'source', id: sourceId },
          });
        }
        continue;
      }

      const sourceWetId = source.workEntryTypeId;
      const sourceBreakHours = source.getBreakHours();
      const sourceSpanSeconds = secondsBetween(source.spanStart, source.spanEnd);
      const outputUnion = dummyIntervals(
        outputIntervals.map((interval) => [interval.start, interval.end] as const),
        true,
      );
      const sourceIntervals =
        input.activeIv?.get(employeeId)?.get(sourceId) ??
        dummyIntervals([[toLocal(source.spanStart, timeZone), toLocal(source.spanEnd, timeZone)]]);
      const remainderSegments = [...sourceIntervals.difference(outputUnion)].filter(
        ([segmentStart, segmentStop]) =>
          utcSecondsBetween(segmentStart, segmentStop, timeZone) >= 1,
      );
      const minOutputStartUtc = minimumDate(
        outputIntervals.map((interval) => toUtc(interval.start, timeZone)),
      );
      const sourcePp: ReadonlySet<number> = new Set<number>();
      const sourceWet = source.workEntryTypeId;

      let subsequent: readonly ResolvedOutputInterval[];
      let breakSpanSeconds: number;
      let breakPoolSeconds: number;

      if (minOutputStartUtc.getTime() <= source.spanStart.getTime()) {
        const first = outputIntervals[0];
        const firstEndUtc = toUtc(first.end, timeZone);
        const extraVals = ruleAnnotationVals(first.rule, first.pp);
        const remainderSeconds = remainderSegments.reduce(
          (total, [segmentStart, segmentStop]) =>
            total + utcSecondsBetween(segmentStart, segmentStop, timeZone),
          0,
        );
        const firstExtended = { ...first, start: toLocal(source.spanStart, timeZone) };
        const breakPool =
          remainderSeconds +
          poolSeconds([firstExtended, ...outputIntervals.slice(1)], sourceWet, sourcePp, timeZone);
        breakPoolSeconds = breakPool < sourceBreakHours * 3600 ? 0 : breakPool;
        breakSpanSeconds = breakPoolSeconds || sourceSpanSeconds;
        const firstBreakVals: Record<string, unknown> = {};
        if (sourceBreakHours) {
          // The source becomes the first output: it always gets its own
          // share (possibly 0) so the break is not counted twice.
          const firstGetsBreak =
            !breakPoolSeconds || (first.wet === sourceWet && sameSet(first.pp, sourcePp));
          firstBreakVals.breakDuration =
            firstGetsBreak && breakSpanSeconds
              ? (secondsBetween(source.spanStart, firstEndUtc) / breakSpanSeconds) *
                sourceBreakHours
              : 0;
        }
        const mainFieldsMatch =
          source.workEntryTypeId === first.wet &&
          source.timeRuleId === first.rule.id &&
          source.spanEnd.getTime() === firstEndUtc.getTime();
        if (!mainFieldsMatch) {
          sourceWrites.push({
            sourceId,
            values: {
              workEntryTypeId: first.wet,
              timeRuleId: first.rule.id,
              ...source.getEndWriteVals(firstEndUtc, first.end),
              ...extraVals,
              ...firstBreakVals,
            },
          });
        } else if (Object.keys(extraVals).length > 0 || Object.keys(firstBreakVals).length > 0) {
          sourceWrites.push({
            sourceId,
            values: { ...extraVals, ...firstBreakVals },
          });
        }
        excessAlloc.push({
          employeeId,
          ruleId: first.rule.id,
          hours: hoursBetween(first.start, first.end),
          sourceId,
          logSource: { kind: 'source', id: sourceId },
        });
        subsequent = outputIntervals.slice(1);
      } else {
        const minOutputStartLocal = minimumDate(outputIntervals.map((interval) => interval.start));
        const breakPool =
          remainderSegments.reduce(
            (total, [segmentStart, segmentStop]) =>
              total + utcSecondsBetween(segmentStart, segmentStop, timeZone),
            0,
          ) + poolSeconds(outputIntervals, sourceWet, sourcePp, timeZone);
        breakPoolSeconds = breakPool < sourceBreakHours * 3600 ? 0 : breakPool;
        breakSpanSeconds = breakPoolSeconds || sourceSpanSeconds;
        const writeVals: Record<string, unknown> = {
          ...source.getEndWriteVals(minOutputStartUtc, minOutputStartLocal),
        };
        if (sourceBreakHours && breakSpanSeconds) {
          writeVals.breakDuration =
            (secondsBetween(source.spanStart, minOutputStartUtc) / breakSpanSeconds) *
            sourceBreakHours;
        }
        sourceWrites.push({ sourceId, values: writeVals });
        subsequent = outputIntervals;
      }

      for (let [segmentStart, segmentStop] of remainderSegments) {
        if (toUtc(segmentStop, timeZone).getTime() <= minOutputStartUtc.getTime()) {
          continue;
        }
        // Snap an end-of-day boundary to the next midnight.
        if (isEndOfDay(segmentStart)) {
          segmentStart = startOfDay(addDays(segmentStart, 1));
        }
        const segmentStartUtc = toUtc(segmentStart, timeZone);
        const segmentStopUtc = toUtc(segmentStop, timeZone);
        const values: Record<string, unknown> = {
          ...source.getRemainderVals(segmentStartUtc, segmentStopUtc),
          workEntryTypeId: sourceWetId,
        };
        if (sourceBreakHours && breakSpanSeconds) {
          values.breakDuration =
            (secondsBetween(segmentStartUtc, segmentStopUtc) / breakSpanSeconds) * sourceBreakHours;
        }
        createVals.push(values);
      }

      for (const interval of subsequent) {
        const intervalStartUtc = toUtc(interval.start, timeZone);
        const intervalEndUtc = toUtc(interval.end, timeZone);
        const createIndex = createVals.length;
        const intervalGetsBreak =
          !breakPoolSeconds || (interval.wet === sourceWet && sameSet(interval.pp, sourcePp));
        const values: Record<string, unknown> = {
          ...source.getOutputVals(interval.rule, intervalStartUtc, intervalEndUtc, interval.pp),
        };
        if (intervalGetsBreak && sourceBreakHours && breakSpanSeconds) {
          values.breakDuration =
            (secondsBetween(intervalStartUtc, intervalEndUtc) / breakSpanSeconds) *
            sourceBreakHours;
        }
        createVals.push(values);
        excessAlloc.push({
          employeeId,
          ruleId: interval.rule.id,
          hours: hoursBetween(interval.start, interval.end),
          sourceId,
          logSource: { kind: 'created', index: createIndex },
        });
      }
    }
  }
}
