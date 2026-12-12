// Pure ports of event.slot constraints.
// Source: odoo-old/addons/event/models/event_slot.py (pinned 67611077d3ee)
//   _check_hours      :47-54
//   _check_time_range :55-70
// Checks return Odoo's message (or null when valid) instead of raising
// ValidationError; locale date and time formatting is passed in.

export interface SlotHoursInput {
  readonly startHour: number;
  readonly endHour: number;
  readonly displayName: string;
}

/** `_check_hours` (:47-54), first failing rule. */
export function checkSlotHours(input: SlotHoursInput): string | null {
  if (
    !(
      input.startHour >= 0 &&
      input.startHour <= 23.99 &&
      input.endHour >= 0 &&
      input.endHour <= 23.99
    )
  ) {
    return 'A slot hour must be between 0:00 and 23:59.';
  }
  if (input.endHour <= input.startHour) {
    return `A slot end hour must be later than its start hour.\n${input.displayName}`;
  }
  return null;
}

export interface SlotTimeRangeInput {
  readonly eventStart: Date;
  readonly eventEnd: Date;
  readonly slotStart: Date;
  readonly slotEnd: Date;
  readonly slotName: string;
  /** `format_date(env, value, date_format="medium")`. */
  readonly formatDate: (value: Date) => string;
  /** `format_time(env, value, time_format="short")`. */
  readonly formatTime: (value: Date) => string;
}

/** `_check_time_range` (:55-70): both slot bounds inside the event's. */
export function checkSlotTimeRange(input: SlotTimeRangeInput): string | null {
  const inside = (value: Date): boolean =>
    input.eventStart.getTime() <= value.getTime() && value.getTime() <= input.eventEnd.getTime();
  if (inside(input.slotStart) && inside(input.slotEnd)) {
    return null;
  }
  return (
    'A slot cannot be scheduled outside of its event time range.\n\n' +
    `Event:\t${input.formatDate(input.eventStart)}, ${input.formatTime(input.eventStart)} - ` +
    `${input.formatDate(input.eventEnd)}, ${input.formatTime(input.eventEnd)}\n` +
    `Slot:\t${input.slotName}`
  );
}
