import { describe, expect, test } from 'bun:test';

import { getEventResourceUrls, getIcsDescription, GOOGLE_CALENDAR_URL, shorten } from '../index';

// Odoo 20 source: odoo-old/addons/website_event/models/event_event.py:491-528
// (pinned 67611077d3ee).
// Odoo tests: odoo-old/addons/website_event/tests/test_event_ics.py
// (test_ics_event_timestamps) and test_event_internals.py
// (test_ics_file_html_description).

const dt = (iso: string): Date => new Date(iso);

describe('getEventResourceUrls (:491-515)', () => {
  // test_event_ics.py: event 2025-04-21 06:30-20:00 UTC, slot 09:00-12:00 UTC.
  const event = {
    id: 5n,
    name: 'Event',
    dateBegin: dt('2025-04-21T06:30:00Z'),
    dateEnd: dt('2025-04-21T20:00:00Z'),
    dateTz: 'UTC',
    details: 'details',
  };

  test('the event dates are formatted in the event timezone', () => {
    expect(getEventResourceUrls(event)).toEqual({
      googleUrl:
        GOOGLE_CALENDAR_URL +
        'action=TEMPLATE&text=Event&dates=20250421T063000%2F20250421T200000&ctz=UTC&details=details',
      iCalUrl: '/event/5/ics',
    });
  });

  test('the slot dates win and the iCal URL carries the slot', () => {
    expect(
      getEventResourceUrls({
        ...event,
        slot: {
          id: 2n,
          startDatetime: dt('2025-04-21T09:00:00Z'),
          endDatetime: dt('2025-04-21T12:00:00Z'),
        },
      }),
    ).toEqual({
      googleUrl:
        GOOGLE_CALENDAR_URL +
        'action=TEMPLATE&text=Event&dates=20250421T090000%2F20250421T120000&ctz=UTC&details=details',
      iCalUrl: '/event/5/ics?slot_id=2',
    });
  });

  test('a non-UTC timezone shifts the wall clock', () => {
    // Australia/Perth is UTC+8 in April.
    const urls = getEventResourceUrls({ ...event, dateTz: 'Australia/Perth' });
    expect(urls.googleUrl).toContain('dates=20250421T143000%2F20250422T040000');
    expect(urls.googleUrl).toContain('ctz=Australia%2FPerth');
  });

  test('the address is added as the location', () => {
    expect(
      getEventResourceUrls({ ...event, contactAddressInline: 'Grand Place, Brussels' }).googleUrl,
    ).toContain('&location=Grand+Place%2C+Brussels');
  });
});

describe('getIcsDescription (:517-528)', () => {
  test('the share link line comes first', () => {
    // test_event_internals.py test_ics_file_html_description: the subtitle is
    // kept verbatim, the description is not markup-escaped.
    expect(
      getIcsDescription({
        eventShareUrl: 'https://x/event/e-1',
        name: 'Event',
        subtitle: 'A plaintext description',
      }),
    ).toBe('<a href="https://x/event/e-1">Event</a>\nA plaintext description');
  });

  test('without a share URL only the subtitle remains', () => {
    expect(
      getIcsDescription({ eventShareUrl: null, name: 'Event', subtitle: 'Only subtitle' }),
    ).toBe('Only subtitle');
    expect(getIcsDescription({ eventShareUrl: null, name: 'Event', subtitle: null })).toBe('');
  });

  test('the subtitle is shortened to 1900 characters', () => {
    const result = getIcsDescription({
      eventShareUrl: null,
      name: 'Event',
      subtitle: 'word '.repeat(500),
    });
    expect(result.length).toBeLessThanOrEqual(1900);
    expect(result.endsWith(' [...]')).toBe(true);
  });
});

describe('shorten (textwrap.shorten)', () => {
  test('collapses whitespace and keeps short text', () => {
    expect(shorten('Hello  world!', 12)).toBe('Hello world!');
    expect(shorten('  one   two  ', 20)).toBe('one two');
  });

  test('truncates at a word boundary with the placeholder', () => {
    expect(shorten('Hello  world!', 11)).toBe('Hello [...]');
    expect(shorten('one two three', 12)).toBe('one [...]');
  });

  test('a width smaller than the placeholder is a hard cut', () => {
    expect(shorten('Hello world', 3)).toBe('Hel');
  });
});
