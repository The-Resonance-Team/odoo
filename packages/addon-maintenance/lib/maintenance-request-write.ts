// Pure ports of the maintenance.request create/write side effects and the
// follower updates.
// Source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), lines 331-337 and 438-492.

import { computeFollowerDiff, type FollowerRow } from '@odoo/addon-mail';
import type { CalendarDate } from '@odoo/addon-resource';

import { addHours, addRepeatInterval, dateOf, type OdooDateTime, type RepeatUnit } from './dates';

/** `cancel_equipment_request` (`:331-332`): the write values. */
export function computeCancelRequestPlan(): {
  readonly state: 'cancelled';
  readonly recurringMaintenance: false;
} {
  return { state: 'cancelled', recurringMaintenance: false };
}

/** `reset_equipment_request` (`:334-337`): back to the first stage. */
export function computeResetRequestPlan(firstStageId: bigint | null): {
  readonly state: 'normal';
  readonly stageId: bigint | null;
} {
  return { state: 'normal', stageId: firstStageId };
}

/**
 * The `create` close-date decisions (`:438-448`): a close date without a
 * done state is cleared, and a done request without one gets today.
 */
export function computeCreateCloseDate(values: {
  readonly closeDate: CalendarDate | null;
  readonly state: string;
  readonly today: CalendarDate;
}): CalendarDate | null {
  if (values.closeDate && values.state !== 'done') return null;
  if (!values.closeDate && values.state === 'done') return values.today;
  return values.closeDate;
}

/**
 * The first branch of `write` (`:453-454`): a stage change without a state
 * value resets a changes-requested or approved request to normal.
 */
export function shouldResetStateOnStageChange(values: {
  readonly hasStageId: boolean;
  readonly hasState: boolean;
  readonly hasValues: boolean;
  readonly state: string;
}): boolean {
  return (
    values.hasValues &&
    !values.hasState &&
    values.hasStageId &&
    (values.state === 'changes_requested' || values.state === 'approved')
  );
}

export interface RecurringCopyPlan {
  readonly scheduleDate: OdooDateTime;
  readonly scheduleEnd: OdooDateTime;
}

/**
 * The recurring copy of `write` (`:455-468`): a done preventive recurring
 * request is copied with its schedule moved by the repeat interval and the
 * end one duration hour later (at least one). A `until` request is copied
 * only while the new date is not after the end date.
 *
 * `repeat_until` is a Date in Odoo; when it is unset the Python comparison
 * would raise, so the port copies nothing and the ledger records it unknown.
 */
export function planRecurringCopy(values: {
  readonly state: string;
  readonly maintenanceType: string;
  readonly recurringMaintenance: boolean;
  readonly scheduleDate: OdooDateTime | null;
  readonly repeatUnit: RepeatUnit;
  readonly repeatInterval: number;
  readonly duration: number;
  readonly repeatType: string;
  readonly repeatUntil: CalendarDate | null;
  readonly now: OdooDateTime;
}): RecurringCopyPlan | null {
  if (values.state !== 'done') return null;
  if (values.maintenanceType !== 'preventive' || !values.recurringMaintenance) return null;
  const scheduleDate = addRepeatInterval(
    values.scheduleDate ?? values.now,
    values.repeatUnit,
    values.repeatInterval,
  );
  const scheduleEnd = addHours(scheduleDate, values.duration || 1);
  if (values.repeatType === 'forever') return { scheduleDate, scheduleEnd };
  if (values.repeatUntil === null) return null;
  return dateOf(scheduleDate) <= values.repeatUntil ? { scheduleDate, scheduleEnd } : null;
}

/**
 * The close-date branch of `write` (`:469-471`): a done state stamps today,
 * any other state value clears an existing close date.
 */
export function computeWriteCloseDate(values: {
  readonly state: string | null;
  readonly closeDate: CalendarDate | null;
  readonly today: CalendarDate;
}): CalendarDate | null {
  if (values.state === 'done') return values.today;
  if (values.state !== null && values.closeDate !== null) return null;
  return values.closeDate;
}

/** The partner ids `_add_followers` subscribes (`:483-486`). */
export function collectRequestPartnerIds(values: {
  readonly ownerPartnerId: bigint | null;
  readonly technicianPartnerIds: readonly bigint[];
}): bigint[] {
  const partners: bigint[] = [];
  const seen = new Set<bigint>();
  for (const id of [
    ...(values.ownerPartnerId !== null ? [values.ownerPartnerId] : []),
    ...values.technicianPartnerIds,
  ]) {
    if (!seen.has(id)) {
      seen.add(id);
      partners.push(id);
    }
  }
  return partners;
}

/**
 * `_add_followers` (`:483-486`): message_subscribe inserts the missing
 * follower rows; the mail follower diff is reused for that decision.
 */
export function planRequestFollowerSubscribe(values: {
  readonly requestId: bigint;
  readonly ownerPartnerId: bigint | null;
  readonly technicianPartnerIds: readonly bigint[];
  readonly existingRows?: readonly FollowerRow[];
}): bigint[] {
  const partnerIds = collectRequestPartnerIds(values);
  const { newFollowers } = computeFollowerDiff(
    {
      resModel: 'maintenance.request',
      resIds: [values.requestId],
      partnerIds,
      checkExisting: true,
    },
    values.existingRows ?? [],
  );
  return (newFollowers.get(values.requestId) ?? []).map((row) => row.partnerId);
}

/**
 * `_add_new_followers` (`:488-492`): the partners added by the write are the
 * current partners minus the snapshot taken before it. The source turns the
 * difference into a Python set; the port keeps the partner order.
 */
export function computeNewFollowerPartnerIds(values: {
  readonly ownerPartnerId: bigint | null;
  readonly technicianPartnerIds: readonly bigint[];
  readonly existingPartnerIds: readonly bigint[];
}): bigint[] {
  const existing = new Set(values.existingPartnerIds);
  return collectRequestPartnerIds(values).filter((id) => !existing.has(id));
}

/**
 * `_track_log_get_default_subtype` (`:254-258`): a stage change uses the
 * status subtype; otherwise the mail thread default (the empty recordset
 * here) is used.
 */
export function computeRequestTrackLogSubtype(values: {
  readonly trackInitValues: readonly string[];
  readonly stageSubtypeId: bigint;
  readonly defaultSubtypeId: bigint | null;
}): bigint | null {
  return values.trackInitValues.includes('stage_id')
    ? values.stageSubtypeId
    : values.defaultSubtypeId;
}
