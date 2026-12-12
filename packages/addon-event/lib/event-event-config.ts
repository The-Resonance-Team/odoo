// Pure ports of event.event configuration computes.
// Source: odoo-old/addons/event/models/event_event.py (pinned 67611077d3ee)
//   _compute_event_share_url    :216-219
//   _compute_tag_ids            :510-518
//   _compute_note               :552-556
//   _compute_kanban_state       :558-562
//   _compute_ticket_instructions:564-569
//   _compute_event_url          :571-574
//   _compute_display_name       :679-697
// The ORM, context and writes stay in the caller.

import { isHtmlEmpty } from './html';

export interface TagIdsValues {
  readonly tagIds: readonly bigint[];
  readonly eventTypeTagIds: readonly bigint[];
}

/**
 * `_compute_tag_ids` (event_event.py:510-518): an event without tags takes
 * the type's tags; existing tags are kept.
 */
export function computeTagIds(values: TagIdsValues): readonly bigint[] {
  if (values.tagIds.length === 0 && values.eventTypeTagIds.length > 0) {
    return values.eventTypeTagIds;
  }
  return values.tagIds;
}

export interface NoteValues {
  readonly note: string | null;
  readonly eventTypeNote: string | null;
}

/**
 * `_compute_note` (event_event.py:552-556): a non-empty type note replaces
 * the event note; a formatting-only note does not.
 */
export function computeNote(values: NoteValues): string | null {
  if (!isHtmlEmpty(values.eventTypeNote)) {
    return values.eventTypeNote;
  }
  return values.note;
}

export interface KanbanStateValues {
  readonly kanbanState: string;
}

/**
 * `_compute_kanban_state` (event_event.py:558-562): a stage change resets the
 * kanban state to normal unless it is cancelled.
 */
export function computeKanbanState(values: KanbanStateValues): string {
  return values.kanbanState !== 'cancel' ? 'normal' : 'cancel';
}

export interface TicketInstructionsValues {
  readonly ticketInstructions: string | null;
  readonly eventTypeTicketInstructions: string | null;
}

/**
 * `_compute_ticket_instructions` (event_event.py:564-569): an empty event
 * instruction takes the non-empty type one.
 */
export function computeTicketInstructions(values: TicketInstructionsValues): string | null {
  if (isHtmlEmpty(values.ticketInstructions) && !isHtmlEmpty(values.eventTypeTicketInstructions)) {
    return values.eventTypeTicketInstructions;
  }
  return values.ticketInstructions;
}

export interface EventUrlValues {
  readonly addressId: bigint | null;
  readonly eventUrl: string | null;
}

/**
 * `_compute_event_url` (event_event.py:571-574): the online URL is cleared
 * for events with a physical location.
 */
export function computeEventUrl(values: EventUrlValues): string | null {
  return values.addressId ? '' : values.eventUrl;
}

/** `_compute_event_share_url` (event_event.py:216-219): the share URL is the event URL. */
export function computeEventShareUrl(eventUrl: string | null): string | null {
  return eventUrl;
}

export interface DisplayNameValues {
  readonly name: string;
  readonly soldOut: boolean;
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
}

/**
 * `_compute_display_name` (event_event.py:679-697), with
 * `name_with_seats_availability` in the context: the name plus the sold-out
 * marker or the remaining seats. Odoo's formatLang is en_US grouping here.
 */
export function computeDisplayName(values: DisplayNameValues): string {
  if (values.soldOut) {
    return `${values.name} (Sold out)`;
  }
  if (values.seatsLimited && values.seatsMax) {
    const remaining = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(
      values.seatsAvailable,
    );
    return `${values.name} (${remaining} seats remaining)`;
  }
  return values.name;
}
