// Pure ports of the pos_event slot selection popup.
// Source: odoo-old/addons/pos_event/static/src/app/components/popup/
// event_slot_selection_popup/event_slot_selection_popup.js (pinned
// 67611077d3ee) :26-90. DOM class changes, dialog service and locale
// formatting are the caller's; date/time formatters are inputs.

export interface SlotSelectionSlot {
  readonly id: number;
  readonly date: string;
  readonly startDatetime: Date;
}

export interface SlotGroupEntry {
  readonly availability: number | undefined;
  readonly slotId: number;
  readonly startDatetime: string;
}

export interface GroupSlotsInput {
  readonly slots: readonly SlotSelectionSlot[];
  readonly availabilityPerSlot: Readonly<Record<string, number | undefined>>;
  readonly now: Date;
  /** `formatDate(slot.date, { format: "MMM dd yyyy, EEEE" })`. */
  readonly formatDate: (date: string) => string;
  /** `slot.start_datetime.toFormat(timeFormat.replace(":ss", ""))`. */
  readonly formatTime: (datetime: Date) => string;
}

/**
 * `slots` getter (:37-56): drops slots strictly before now (a slot at now
 * stays), groups the rest by the formatted slot day, preserving slot order
 * within each group.
 */
export function groupSlotSelection(input: GroupSlotsInput): Record<string, SlotGroupEntry[]> {
  const groups: Record<string, SlotGroupEntry[]> = {};
  for (const slot of input.slots) {
    if (slot.startDatetime.getTime() < input.now.getTime()) {
      continue;
    }
    const date = input.formatDate(slot.date);
    (groups[date] ??= []).push({
      availability: input.availabilityPerSlot[String(slot.id)],
      slotId: slot.id,
      startDatetime: input.formatTime(slot.startDatetime),
    });
  }
  return groups;
}

/** `select` guard (:61): a selection needs an existing slot with a truthy availability. */
export function isSlotSelectable(
  slotExists: boolean,
  availability: number | undefined | false | null,
): boolean {
  return Boolean(slotExists) && Boolean(availability);
}

export interface SlotSelectionConfirmInput {
  readonly slotId: number | null | false | undefined;
  readonly availabilityPerSlot: Readonly<Record<string, number | undefined>>;
  readonly selectedSlotDisplay: string;
}

export interface SlotSelectionAlert {
  readonly kind: 'alert';
  readonly title: string;
  readonly body: string;
}

export interface SlotSelectionPayload {
  readonly kind: 'payload';
  readonly payload: {
    readonly slotAvailability: number | undefined;
    readonly slotId: number;
    readonly slotName: string;
  };
}

export type SlotSelectionConfirmPlan = SlotSelectionAlert | SlotSelectionPayload;

/** `confirm` (:73-87): error without a selected slot, else the popup payload. */
export function planSlotSelectionConfirm(
  input: SlotSelectionConfirmInput,
): SlotSelectionConfirmPlan {
  if (!input.slotId) {
    return { kind: 'alert', title: 'Error', body: 'Please select a slot.' };
  }
  return {
    kind: 'payload',
    payload: {
      slotAvailability: input.availabilityPerSlot[String(input.slotId)],
      slotId: input.slotId,
      slotName: input.selectedSlotDisplay,
    },
  };
}
