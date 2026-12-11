// Base _resolve_output_intervals of hr.time.rule.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:675-693
// (pinned 67611077d3ee). The hr_holidays override (merging consecutive
// slices) lives in addon-hr-holidays, outside this package's tier.

import type { PipelineInterval, TimeRule } from './types';
import { rulePp } from './types';

export interface ResolvedOutputInterval extends PipelineInterval {
  readonly wet: number;
  readonly rule: TimeRule;
}

/**
 * _resolve_output_intervals (:675-693): sort by start, drop empty intervals
 * and intervals without type, set the type to the rule's or the current one,
 * and unite the premium pays of the rule and of the rules it displaced.
 */
export function resolveOutputIntervals(
  intervals: Iterable<PipelineInterval>,
): ResolvedOutputInterval[] {
  const result: ResolvedOutputInterval[] = [];
  const sorted = [...intervals].sort((left, right) => left.start.getTime() - right.start.getTime());
  for (const interval of sorted) {
    if (interval.rule == null) continue;
    const wet = interval.rule.workEntryTypeId ?? interval.wet;
    if (wet == null || interval.end.getTime() <= interval.start.getTime()) {
      continue;
    }
    const pp = new Set<number>();
    for (const rule of [...interval.acc, interval.rule]) {
      for (const premiumPay of rulePp(rule)) pp.add(premiumPay);
    }
    result.push({ ...interval, wet, pp, rule: interval.rule });
  }
  return result;
}
