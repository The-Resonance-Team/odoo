import { describe, expect, test } from 'bun:test';

import {
  computeDisplayName,
  computeEventShareUrl,
  computeEventUrl,
  computeKanbanState,
  computeNote,
  computeTagIds,
  computeTicketInstructions,
} from '../index';

// Odoo 20 source: odoo-old/addons/event/models/event_event.py (pinned
// 67611077d3ee)
//   _compute_event_share_url     :216-219
//   _compute_tag_ids             :510-518
//   _compute_note                :552-556
//   _compute_kanban_state        :558-562
//   _compute_ticket_instructions :564-569
//   _compute_event_url           :571-574
//   _compute_display_name        :679-697
// Odoo tests: odoo-old/addons/event/tests/test_event_internals.py

describe('computeTagIds (_compute_tag_ids, :510-518)', () => {
  test('an event without tags takes the type tags', () => {
    expect(computeTagIds({ tagIds: [], eventTypeTagIds: [1n, 2n] })).toEqual([1n, 2n]);
    expect(computeTagIds({ tagIds: [3n], eventTypeTagIds: [1n, 2n] })).toEqual([3n]);
    expect(computeTagIds({ tagIds: [], eventTypeTagIds: [] })).toEqual([]);
  });
});

describe('computeNote (_compute_note, :552-556)', () => {
  test('a formatting-only type note does not replace the event note', () => {
    // test_event_internals.py:253-273 (test_event_configuration_note_from_type):
    // '<p><br></p>' is empty, '<p>Event Type Note</p>' is not.
    expect(computeNote({ note: '<p>Event Note</p>', eventTypeNote: '<p><br></p>' })).toBe(
      '<p>Event Note</p>',
    );
    expect(
      computeNote({ note: '<p>Event Note</p>', eventTypeNote: '<p>Event Type Note</p>' }),
    ).toBe('<p>Event Type Note</p>');
    expect(computeNote({ note: '<p>Event Note</p>', eventTypeNote: null })).toBe(
      '<p>Event Note</p>',
    );
  });
});

describe('computeKanbanState (_compute_kanban_state, :558-562)', () => {
  test('a stage change resets the state unless cancelled', () => {
    expect(computeKanbanState({ kanbanState: 'normal' })).toBe('normal');
    expect(computeKanbanState({ kanbanState: 'done' })).toBe('normal');
    expect(computeKanbanState({ kanbanState: 'blocked' })).toBe('normal');
    expect(computeKanbanState({ kanbanState: 'cancel' })).toBe('cancel');
  });
});

describe('computeTicketInstructions (_compute_ticket_instructions, :564-569)', () => {
  test('an empty event instruction takes the type one', () => {
    expect(
      computeTicketInstructions({
        ticketInstructions: '',
        eventTypeTicketInstructions: '<p>Type</p>',
      }),
    ).toBe('<p>Type</p>');
    expect(
      computeTicketInstructions({
        ticketInstructions: '<p>Event</p>',
        eventTypeTicketInstructions: '<p>Type</p>',
      }),
    ).toBe('<p>Event</p>');
  });
});

describe('computeEventUrl and computeEventShareUrl (:216-219, :571-574)', () => {
  test('a physical location clears the online URL', () => {
    expect(computeEventUrl({ addressId: 1n, eventUrl: 'https://online.example.com' })).toBe('');
    expect(computeEventUrl({ addressId: null, eventUrl: 'https://online.example.com' })).toBe(
      'https://online.example.com',
    );
    expect(computeEventShareUrl('https://online.example.com')).toBe('https://online.example.com');
  });
});

describe('computeDisplayName (_compute_display_name, :679-697)', () => {
  test('sold out marker, remaining seats or the plain name', () => {
    const base = { name: 'Test Event', seatsLimited: false, seatsMax: 0, seatsAvailable: 0 };
    expect(computeDisplayName({ ...base, soldOut: true })).toBe('Test Event (Sold out)');
    expect(
      computeDisplayName({
        ...base,
        soldOut: false,
        seatsLimited: true,
        seatsMax: 10,
        seatsAvailable: 1234,
      }),
    ).toBe('Test Event (1,234 seats remaining)');
    expect(computeDisplayName({ ...base, soldOut: false })).toBe('Test Event');
  });
});
