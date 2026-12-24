import { describe, expect, test } from 'bun:test';

import { groupSlotSelection, isSlotSelectable, planSlotSelectionConfirm } from '../sale';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/components/popup/
// event_slot_selection_popup/event_slot_selection_popup.js (pinned
// 67611077d3ee) :26-90 and its Odoo unit test.

describe('EventSlotSelectionPopup (event_slot_selection_popup.js)', () => {
  const now = new Date('2019-03-10T12:00:00.000Z');
  const slots = [
    { id: 1, date: '2019-03-09', startDatetime: new Date('2019-03-09T11:00:00.000Z') },
    { id: 2, date: '2019-03-11', startDatetime: new Date('2019-03-11T11:00:00.000Z') },
    { id: 3, date: '2019-03-11', startDatetime: new Date('2019-03-11T13:00:00.000Z') },
    { id: 4, date: '2019-03-12', startDatetime: new Date('2019-03-12T09:00:00.000Z') },
  ];

  test('groups future slots by formatted day and fills availability', () => {
    const groups = groupSlotSelection({
      slots,
      availabilityPerSlot: { 2: 10, 4: 0 },
      now,
      formatDate: (date) => date,
      formatTime: (datetime) => datetime.toISOString(),
    });
    expect(Object.keys(groups)).toEqual(['2019-03-11', '2019-03-12']);
    expect(groups['2019-03-11']).toEqual([
      {
        availability: 10,
        slotId: 2,
        startDatetime: '2019-03-11T11:00:00.000Z',
      },
      {
        availability: undefined,
        slotId: 3,
        startDatetime: '2019-03-11T13:00:00.000Z',
      },
    ]);
    expect(groups['2019-03-12'][0]).toMatchObject({ availability: 0, slotId: 4 });
  });

  test('keeps a slot exactly at now', () => {
    const groups = groupSlotSelection({
      slots: [{ id: 9, date: 'd', startDatetime: now }],
      availabilityPerSlot: { 9: 1 },
      now,
      formatDate: (date) => date,
      formatTime: (datetime) => datetime.toISOString(),
    });
    expect(groups.d).toHaveLength(1);
  });

  test('confirm payload matches the Odoo unit test', () => {
    expect(
      planSlotSelectionConfirm({
        slotId: 1,
        availabilityPerSlot: { 1: 10 },
        selectedSlotDisplay: 'Mar 11 2019, Monday, 12:00 PM',
      }),
    ).toEqual({
      kind: 'payload',
      payload: {
        slotAvailability: 10,
        slotId: 1,
        slotName: 'Mar 11 2019, Monday, 12:00 PM',
      },
    });
    expect(
      planSlotSelectionConfirm({
        slotId: false,
        availabilityPerSlot: {},
        selectedSlotDisplay: '',
      }),
    ).toEqual({ kind: 'alert', title: 'Error', body: 'Please select a slot.' });
  });

  test('select guard needs the slot and a truthy availability', () => {
    expect(isSlotSelectable(true, 10)).toBe(true);
    expect(isSlotSelectable(true, 0)).toBe(false);
    expect(isSlotSelectable(true, undefined)).toBe(false);
    expect(isSlotSelectable(false, 10)).toBe(false);
  });
});
