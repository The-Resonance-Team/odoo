import { describe, expect, test } from 'bun:test';
import {
  formatCalendarParam,
  getIcsTrackValues,
  getTrackCalendarDescription,
  getTrackCalendarReminderDates,
  getTrackCalendarReminderTimesWarning,
  getTrackCalendarUrls,
  GOOGLE_CALENDAR_URL,
} from '../index';

const eventDateBegin = new Date('2026-03-05T08:00:00Z');
const eventDateEnd = new Date('2026-03-05T09:00:00Z');

describe('track calendar', () => {
  test('reminder dates fall back to the event dates', () => {
    expect(
      getTrackCalendarReminderDates({ date: null, dateEnd: null, eventDateBegin, eventDateEnd }),
    ).toEqual({ dateBegin: eventDateBegin, dateEnd: eventDateEnd });
    const date = new Date('2026-03-06T10:00:00Z');
    const dateEnd = new Date('2026-03-06T11:00:00Z');
    expect(getTrackCalendarReminderDates({ date, dateEnd, eventDateBegin, eventDateEnd })).toEqual({
      dateBegin: date,
      dateEnd,
    });
  });

  test('the times warning only appears without a track date', () => {
    expect(getTrackCalendarReminderTimesWarning(eventDateBegin)).toBe('');
    const warning = getTrackCalendarReminderTimesWarning(null);
    expect(warning).toContain('<strong><u>Note</u></strong>');
    expect(warning).toContain('correspond to those of the event');
  });

  test('description links the track page, shortens the text and warns', () => {
    const description = getTrackCalendarDescription({
      baseUrl: 'https://example.com',
      websiteUrl: '/event/e/track/t',
      name: '<Talk>',
      description: '<p>Hello&nbsp;world</p>',
      date: null,
    });
    expect(description).toBe(
      "<a href='https://example.com/event/e/track/t'>&lt;Talk&gt;</a>\n" +
        // shorten collapses whitespace, and Python str.split() treats nbsp as whitespace.
        'Hello world\n\n' +
        getTrackCalendarReminderTimesWarning(null),
    );
  });

  test('calendar date parameter is the wall clock in the timezone', () => {
    const instant = new Date('2026-03-05T10:15:30Z');
    expect(formatCalendarParam(instant, 'UTC')).toBe('20260305T101530');
    expect(formatCalendarParam(instant, 'Europe/Brussels')).toBe('20260305T111530');
  });

  test('google and iCal urls', () => {
    expect(
      getTrackCalendarUrls({
        eventName: 'Conf',
        eventId: 3,
        trackId: 4,
        trackName: 'Talk',
        date: null,
        dateEnd: null,
        eventDateBegin,
        eventDateEnd,
        dateTz: 'UTC',
        contactAddressInline: 'Street 1',
        locationName: 'Room A',
        baseUrl: 'https://example.com',
        description: 'Desc',
      }),
    ).toEqual({
      googleUrl:
        GOOGLE_CALENDAR_URL +
        'action=TEMPLATE&text=Conf%3A+Talk&dates=20260305T080000%2F20260305T090000&ctz=UTC&details=Desc&location=Street+1%2C+Room+A',
      iCalUrl: 'https://example.com/event/3/track/4/ics',
    });
  });

  test('no location when neither address nor track location is set', () => {
    const urls = getTrackCalendarUrls({
      eventName: 'Conf',
      eventId: 3,
      trackId: 4,
      trackName: 'Talk',
      date: null,
      dateEnd: null,
      eventDateBegin,
      eventDateEnd,
      dateTz: 'UTC',
      contactAddressInline: null,
      locationName: null,
      baseUrl: 'https://example.com',
      description: 'Desc',
    });
    expect(urls.googleUrl).toContain('&location=');
    expect(urls.googleUrl.endsWith('&location=')).toBe(true);
  });

  test('iCal values are the serialized VEVENT fields', () => {
    const now = new Date('2026-03-01T00:00:00Z');
    const values = getIcsTrackValues({
      now,
      name: 'Talk',
      description: 'Desc',
      date: null,
      dateEnd: null,
      eventDateBegin,
      eventDateEnd,
      dateTz: 'Europe/Brussels',
      contactAddressInline: null,
      locationName: null,
    });
    expect(values).toEqual({
      created: now,
      dtstart: eventDateBegin,
      dtend: eventDateEnd,
      timeZone: 'Europe/Brussels',
      summary: 'Talk',
      description: 'Desc',
      location: null,
    });
    expect(
      getIcsTrackValues({
        now,
        name: 'Talk',
        description: 'Desc',
        date: null,
        dateEnd: null,
        eventDateBegin,
        eventDateEnd,
        dateTz: 'UTC',
        contactAddressInline: 'Street 1',
        locationName: 'Room A',
      }).location,
    ).toBe('Street 1, Room A');
  });
});
