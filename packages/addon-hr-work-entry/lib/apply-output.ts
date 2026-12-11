// _apply_output orchestration: plan the deficit and the excess, then report
// whether any source was processed. No DML.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:695-951
// (pinned 67611077d3ee).

import { planDeficitOutput } from './apply-output-deficit';
import { planExcessOutput } from './apply-output-excess';
import type { AllocationRow, ApplyOutputInput, ApplyOutputResult, SourceWrite } from './rule-types';

/**
 * _apply_output (:695-951): the values to write on the sources, the records
 * to create and the allocation rows. `created` is null when there is no
 * source, as Odoo returns None.
 */
export function applyOutput(input: ApplyOutputInput): ApplyOutputResult {
  const createVals: Record<string, unknown>[] = [];
  const allSourceIds = new Set<number>();
  const excessAlloc: AllocationRow[] = [];
  const deficitAlloc: AllocationRow[] = [];
  const sourceWrites: SourceWrite[] = [];

  planDeficitOutput(input, createVals, deficitAlloc, allSourceIds);
  planExcessOutput(input, createVals, excessAlloc, sourceWrites, allSourceIds);

  return {
    created: allSourceIds.size === 0 ? null : createVals,
    allSourceIds,
    excessAlloc,
    deficitAlloc,
    sourceWrites,
  };
}
