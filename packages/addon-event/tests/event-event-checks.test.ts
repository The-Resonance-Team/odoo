import { describe, expect, test } from 'bun:test';

import { checkClosingDate, checkEventUrl, checkSlotsDates, onchangeEventUrl } from '../index';

// Odoo 20 source: odoo-old/addons/event/models/event_event.py (pinned
// 67611077d3ee)
//   _check_slots_dates  :576-598
//   _check_closing_date :600-604
//   _check_event_url    :606-611
//   _onchange_event_url :613-619
// Odoo tests: test_event_slot.py covers slot ranges; the URL and closing
// date checks have no direct test.

const dt = (iso: string): Date => new Date(iso);

describe('checkSlotsDates (_check_slots_dates, :576-598)', () => {
  const base = {
    isMultiSlots: true,
    name: 'Test Event',
    dateBegin: dt('2025-04-21T06:30:00Z'),
    dateEnd: dt('2025-08-21T17:45:00Z'),
  };
  const inside = {
    startDatetime: dt('2025-04-21T07:00:00Z'),
    endDatetime: dt('2025-04-21T10:00:00Z'),
  };

  test('slots inside the event range pass', () => {
    // test_event_slot.py:16-52 creates slots inside the reference range.
    expect(checkSlotsDates({ ...base, slots: [inside] })).toBeNull();
  });

  test('a slot outside the range reports the event name', () => {
    expect(
      checkSlotsDates({
        ...base,
        slots: [
          { startDatetime: dt('2025-04-21T05:00:00Z'), endDatetime: dt('2025-04-21T10:00:00Z') },
        ],
      }),
    ).toBe('These events cannot have slots scheduled outside of their time range:\n- Test Event');
    expect(
      checkSlotsDates({
        ...base,
        slots: [
          { startDatetime: dt('2025-04-21T07:00:00Z'), endDatetime: dt('2025-09-01T00:00:00Z') },
        ],
      }),
    ).toContain('Test Event');
  });

  test('non multi-slot events and empty slot lists pass', () => {
    expect(checkSlotsDates({ ...base, isMultiSlots: false, slots: [inside] })).toBeNull();
    expect(checkSlotsDates({ ...base, slots: [] })).toBeNull();
  });
});

describe('checkClosingDate (_check_closing_date, :600-604)', () => {
  test('the end cannot be earlier than the start', () => {
    expect(
      checkClosingDate({
        dateBegin: dt('2020-02-01T00:00:00Z'),
        dateEnd: dt('2020-01-31T00:00:00Z'),
      }),
    ).toBe('The closing date cannot be earlier than the beginning date.');
    expect(
      checkClosingDate({
        dateBegin: dt('2020-01-31T00:00:00Z'),
        dateEnd: dt('2020-01-31T00:00:00Z'),
      }),
    ).toBeNull();
  });
});

describe('checkEventUrl and onchangeEventUrl (:606-619)', () => {
  test('a set URL needs a scheme and a netloc', () => {
    expect(checkEventUrl({ eventUrl: null })).toBeNull();
    expect(checkEventUrl({ eventUrl: 'https://example.com/event' })).toBeNull();
    expect(checkEventUrl({ eventUrl: 'example.com/event' })).toBe(
      'Please enter a valid event URL.',
    );
    expect(checkEventUrl({ eventUrl: 'mailto:event@example.com' })).toBe(
      'Please enter a valid event URL.',
    );
    // urlparse('http:example.com') has scheme 'http' and an empty netloc, so
    // Odoo rejects it even though the WHATWG parser reads a host.
    expect(checkEventUrl({ eventUrl: 'http:example.com' })).toBe('Please enter a valid event URL.');
    // urlparse does not validate the host: 'https://exa mple.com' keeps the
    // netloc 'exa mple.com' and Odoo accepts it.
    expect(checkEventUrl({ eventUrl: 'https://exa mple.com' })).toBeNull();
  });

  test('a missing scheme is prefixed with https://', () => {
    expect(onchangeEventUrl({ eventUrl: null })).toBeNull();
    expect(onchangeEventUrl({ eventUrl: 'https://example.com' })).toBe('https://example.com');
    expect(onchangeEventUrl({ eventUrl: 'http://example.com' })).toBe('http://example.com');
    expect(onchangeEventUrl({ eventUrl: 'www.example.com' })).toBe('https://www.example.com');
    expect(onchangeEventUrl({ eventUrl: 'ftp://example.com' })).toBe('https://ftp://example.com');
    expect(onchangeEventUrl({ eventUrl: 'https://exa mple.com' })).toBe('https://exa mple.com');
  });
});
