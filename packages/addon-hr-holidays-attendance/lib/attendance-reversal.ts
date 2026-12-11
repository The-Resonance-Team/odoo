// Pure decision of the hr_holidays_attendance reversal on hr.attendance writes.
// Source: odoo-old/addons/hr_holidays_attendance/models/hr_attendance.py:5-40
// (pinned 67611077d3ee). The _reverse_allocation_credits call, the write and
// the ondelete handler stay in the caller.

/** Fields whose change invalidates previously credited allocations (:5-6). */
export const TIME_FIELDS = ['check_in', 'check_out', 'employee_id'] as const;

/** States in which an attendance no longer counts as valid source material (:8-9). */
export const INVALID_STATES = ['refused', 'draft'] as const;

/** One attendance being written, with its current state. */
export interface AttendanceReversalRow {
  readonly id: bigint;
  /** The stored state before the write. */
  readonly state: string;
}

export interface AttendanceReversalValues {
  /** `self`: the attendances of the write, in recordset order. */
  readonly attendances: readonly AttendanceReversalRow[];
  /** `vals`: the field values of the write. */
  readonly vals: Readonly<Record<string, unknown>>;
  /** `self.env.context.get('skip_time_rules')`. */
  readonly skipTimeRules: boolean;
}

/**
 * `write` (:18-35), the part before `super().write`: the ids whose logged
 * allocation credits must be reversed. A time-field write reverses every
 * attendance (unless the context skips time rules); a write to a refused or
 * draft state reverses the attendances that were validated. The result is
 * Odoo's `to_reverse` set in recordset order, duplicates removed.
 */
export function planAttendanceCreditReversal(values: AttendanceReversalValues): bigint[] {
  const toReverse = new Set<bigint>();
  const writtenFields = Object.keys(values.vals);
  if (!values.skipTimeRules && TIME_FIELDS.some((field) => writtenFields.includes(field))) {
    for (const attendance of values.attendances) {
      toReverse.add(attendance.id);
    }
  }
  const state = values.vals.state;
  if (typeof state === 'string' && (INVALID_STATES as readonly string[]).includes(state)) {
    for (const attendance of values.attendances) {
      if (attendance.state === 'validated') {
        toReverse.add(attendance.id);
      }
    }
  }
  return values.attendances.map((attendance) => attendance.id).filter((id) => toReverse.has(id));
}

/**
 * `_reverse_credits_on_unlink` (:37-40): the deleted attendances are exactly
 * the ids whose credits are reversed. `@api.ondelete(at_uninstall=False)`
 * means the handler is not registered during module uninstall; that flag is
 * part of the ORM registration, not this pure port.
 */
export function attendanceIdsOnUnlink(attendances: readonly { readonly id: bigint }[]): bigint[] {
  return attendances.map((attendance) => attendance.id);
}
