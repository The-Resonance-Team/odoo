// Pure parts of hr.time.rule.source.mixin.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule_source_mixin.py
// (pinned 67611077d3ee):
//   _to_local_date                          :14-27
//   _get_pipeline_intervals_local (default)  :85-99
//   _get_source_extra_fields_domain          :101-106
//   _get_write_source_extra_source_fields    :108-113
//   _get_time_rule_break_hours               :115-120
//   _get_time_rule_end_write_vals            :122-131
//   _get_time_rule_deficit_already_covered   :146-176
//   _merge_rule_outputs                     :228-234
//   _merge_active_iv                        :236-242
// The searches, writes, crons and triggers are the caller's.

import { Intervals } from '@odoo/addon-resource';

import { dateKey, toLocal } from './datetime';
import { dummyIntervals, sumIntervals } from './interval-ops';

/** _to_local_date (:14-27): the date of an instant in the employee timezone. */
export function toLocalDate(timeZone: string | null | undefined, instant: Date): string {
  return dateKey(toLocal(instant, timeZone || 'UTC'));
}

/**
 * _get_pipeline_intervals_local default (:85-99): the whole span, converted
 * from naive UTC to the employee's naive local time.
 */
export function getPipelineIntervalsLocalDefault(
  spanStartUtc: Date,
  spanEndUtc: Date,
  timeZone: string | null | undefined,
): [Date, Date][] {
  const zone = timeZone || 'UTC';
  return [[toLocal(spanStartUtc, zone), toLocal(spanEndUtc, zone)]];
}

/** _get_source_extra_fields_domain default (:101-106): no extra condition. */
export function getSourceExtraFieldsDomainDefault(): string[] {
  return [];
}

/** _get_write_source_extra_source_fields default (:108-113): nothing extra. */
export function getWriteSourceExtraSourceFieldsDefault(): ReadonlySet<string> {
  return new Set<string>();
}

/** _get_time_rule_break_hours default (:115-120): Odoo's False is 0. */
export function getTimeRuleBreakHours(breakHours: number | null | undefined): number {
  return breakHours ?? 0;
}

/** _get_time_rule_end_write_vals default (:122-131): move the end field. */
export function getTimeRuleEndWriteVals(spanEndField: string, endUtc: Date): Record<string, Date> {
  return { [spanEndField]: endUtc };
}

export interface DeficitAlreadyCoveredInput {
  /** `rule.work_entry_type_id`; without it Odoo returns 0. */
  readonly ruleWorkEntryTypeId: number | null;
  readonly employeeId: number;
  /** `df`, naive UTC. */
  readonly startUtc: Date;
  /** `end_utc`, naive UTC. */
  readonly endUtc: Date;
  /** The rows the domain would return, as spans. */
  readonly existing: readonly { readonly spanStart: Date; readonly spanEnd: Date }[];
}

/**
 * _get_time_rule_deficit_already_covered (:146-176): the hours of the window
 * already covered by outputs of the rule's type. The search domain
 * (employee, type, time_rule_id set, overlap, extra fields) selects
 * `existing` in the caller.
 */
export function getDeficitAlreadyCovered(input: DeficitAlreadyCoveredInput): number {
  if (input.ruleWorkEntryTypeId == null) return 0;
  if (input.existing.length === 0) return 0;
  const window = dummyIntervals([[input.startUtc, input.endUtc]]);
  const existing = dummyIntervals(
    input.existing.map((row) => [row.spanStart, row.spanEnd] as const),
  );
  return sumIntervals(existing.intersection(window));
}

/** _merge_rule_outputs (:228-234): concatenate per employee and source. */
export function mergeRuleOutputs<T>(
  left: ReadonlyMap<number, ReadonlyMap<number, readonly T[]>>,
  right: ReadonlyMap<number, ReadonlyMap<number, readonly T[]>>,
): Map<number, Map<number, T[]>> {
  const merged = new Map<number, Map<number, T[]>>();
  for (const source of [left, right]) {
    for (const [employeeId, bySource] of source) {
      const inner = merged.get(employeeId) ?? new Map<number, T[]>();
      merged.set(employeeId, inner);
      for (const [sourceId, items] of bySource) {
        const existing = inner.get(sourceId);
        if (existing) existing.push(...items);
        else inner.set(sourceId, [...items]);
      }
    }
  }
  return merged;
}

/** _merge_active_iv (:236-242): unite the intervals per employee and source. */
export function mergeActiveIv(
  left: ReadonlyMap<number, ReadonlyMap<number, Intervals<Date, null>>>,
  right: ReadonlyMap<number, ReadonlyMap<number, Intervals<Date, null>>>,
): Map<number, Map<number, Intervals<Date, null>>> {
  const merged = new Map<number, Map<number, Intervals<Date, null>>>();
  for (const source of [left, right]) {
    for (const [employeeId, bySource] of source) {
      const inner = merged.get(employeeId) ?? new Map<number, Intervals<Date, null>>();
      merged.set(employeeId, inner);
      for (const [sourceId, intervals] of bySource) {
        const existing = inner.get(sourceId) ?? new Intervals<Date, null>();
        inner.set(sourceId, existing.union(intervals));
      }
    }
  }
  return merged;
}
