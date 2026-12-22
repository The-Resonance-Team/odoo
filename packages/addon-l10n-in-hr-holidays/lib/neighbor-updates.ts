// Pure port of the neighbour refresh of the Indian sandwich rule.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:278-327
//   _l10n_in_update_neighbors_duration_after_change
// reached by _ondelete_refresh_neighbors (:329-331), action_refuse (:333-336),
// action_approve (:338-341) and _action_user_cancel (:343-346)
// (pinned 67611077d3ee).

import { isFullDayRequest } from './full-day';
import { prepareSandwichContext } from './sandwich-context';
import { applySandwichRule } from './sandwich-rule';
import { getLinkedLeaves } from './sandwich-links';
import type { SandwichContextInput, SandwichDuration, SandwichLeave } from './types';

export interface NeighborUpdateInput extends SandwichContextInput {
  /** `super(HrLeave, neighbors)._get_durations()`: the baseline duration per leave id. */
  readonly baseDurations: ReadonlyMap<bigint, SandwichDuration>;
}

/** One `neighbor.write(...)` of the refresh. */
export interface NeighborDurationWrite {
  readonly leaveId: bigint;
  /** Null for the flag-only write of a refused or cancelled recordset (:282-283). */
  readonly duration: SandwichDuration | null;
  readonly containsSandwichLeaves: boolean;
}

function addUnique(target: SandwichLeave[], leaves: readonly SandwichLeave[]): void {
  for (const leave of leaves) {
    if (!target.some((existing) => existing.id === leave.id)) {
      target.push(leave);
    }
  }
}

/**
 * `_l10n_in_update_neighbors_duration_after_change` (hr_leave.py:278-327): the
 * writes that bring the linked leaves back in line after one changes state.
 * Refused or cancelled records first get the flag cleared (:282-283); the
 * neighbours are the linked leaves without self, plus self when it is approved
 * (:285-293). Each neighbour is rewritten from the baseline, sandwich-adjusted
 * when it is a full-day request (:300-326). Order follows the input arrays.
 */
export function planNeighborDurationUpdates(
  input: NeighborUpdateInput,
): readonly NeighborDurationWrite[] {
  const writes: NeighborDurationWrite[] = [];
  const context = prepareSandwichContext(input);
  if (context.indianLeaves.length === 0) {
    return writes;
  }
  if (input.leaves.every((leave) => leave.state === 'refuse' || leave.state === 'cancel')) {
    for (const leave of input.leaves) {
      writes.push({ leaveId: leave.id, duration: null, containsSandwichLeaves: false });
    }
  }

  const linked = getLinkedLeaves(context.indianLeaves, context);
  const selfIds = new Set(input.leaves.map((leave) => leave.id));
  const neighbors: SandwichLeave[] = [];
  addUnique(neighbors, linked.before);
  addUnique(neighbors, linked.after);
  const withoutSelf = neighbors.filter((leave) => !selfIds.has(leave.id));
  if (withoutSelf.length === 0) {
    return writes;
  }
  let toUpdate = withoutSelf;
  if (input.leaves.some((leave) => leave.state === 'validate' || leave.state === 'validate1')) {
    const withSelf = [...withoutSelf];
    addUnique(withSelf, input.leaves);
    toUpdate = withSelf;
  }

  for (const neighbor of toUpdate) {
    const base = input.baseDurations.get(neighbor.id) ?? {
      days: neighbor.numberOfDays,
      hours: neighbor.numberOfHours,
    };
    if (
      !isFullDayRequest({
        requestUnit: neighbor.requestUnit,
        requestDateFromPeriod: neighbor.requestDateFromPeriod,
        requestDateToPeriod: neighbor.requestDateToPeriod,
        hours: base.hours,
        numberOfHours: neighbor.numberOfHours,
        defaultHours: neighbor.defaultHours,
      })
    ) {
      writes.push({ leaveId: neighbor.id, duration: base, containsSandwichLeaves: false });
      continue;
    }
    const updatedDays = applySandwichRule(neighbor, context);
    if (updatedDays && updatedDays !== base.days) {
      const newHours = base.days ? updatedDays * (base.hours / base.days) : base.hours;
      writes.push({
        leaveId: neighbor.id,
        duration: { days: updatedDays, hours: newHours },
        containsSandwichLeaves: true,
      });
    } else {
      writes.push({ leaveId: neighbor.id, duration: base, containsSandwichLeaves: false });
    }
  }
  return writes;
}
