// Interval construction shared by the work entry generation ports.
// Source: odoo-old/odoo/tools/intervals.py (the engine is ported in
// @odoo/addon-resource) and the Intervals(...) calls of
// addons/hr_work_entry/models/hr_version.py (pinned 67611077d3ee).

import { Intervals } from '@odoo/addon-resource';
import type { SourceInterval, WorkEntrySourceRecord } from './types';

/** The payload of a source interval: the records that produced it. */
export type SourcePayload = readonly WorkEntrySourceRecord[];

/** Source intervals of one resource. */
export type SourceIntervals = Intervals<Date, SourcePayload>;

/**
 * Odoo's recordset union (`records_a | records_b`): the records of both
 * operands once, by id. Odoo iterates a recordset in its model order; the port
 * keeps the first-seen order (left operand first) and documents that in the
 * ledger.
 */
export function unionSourceRecords(left: SourcePayload, right: SourcePayload): SourcePayload {
  const seen = new Set<bigint>();
  const result: WorkEntrySourceRecord[] = [];
  for (const record of [...left, ...right]) {
    if (!seen.has(record.id)) {
      seen.add(record.id);
      result.push(record);
    }
  }
  return result;
}

/** Odoo's Intervals(iterable, keep_distinct=...). */
export function sourceIntervals(
  intervals: Iterable<SourceInterval>,
  keepDistinct = false,
): SourceIntervals {
  return new Intervals<Date, SourcePayload>([...intervals], {
    keepDistinct,
    mergeRecords: unionSourceRecords,
  });
}

/** The empty interval collection. */
export function emptySourceIntervals(): SourceIntervals {
  return sourceIntervals([]);
}
