import { describe, expect, test } from 'bun:test';
import {
  computeCtaTimeData,
  computeTrackIsOneDay,
  computeTrackTimeData,
  planTrackDateValues,
} from '../index';

const now = new Date('2025-03-05T14:00:00Z');
const HOUR = 3_600_000;
const MINUTE = 60_000;

describe('track date plan', () => {
  // The table of odoo-old/addons/website_event_track/tests/test_track_internals.py
  // TestTrackData.test_track_duration.
  const end = new Date(now.getTime() + 6 * HOUR + 15 * MINUTE);
  test('resolves date, date_end and duration like Odoo create', () => {
    expect(planTrackDateValues({ date: now, duration: 4.5 })).toEqual({
      date: now,
      dateEnd: new Date(now.getTime() + 4.5 * HOUR),
      duration: 4.5,
    });
    expect(planTrackDateValues({ date: now, dateEnd: end })).toEqual({
      date: now,
      dateEnd: end,
      duration: 6.25,
    });
    expect(planTrackDateValues({ date: now, duration: null })).toEqual({
      date: now,
      dateEnd: now,
      duration: 0,
    });
    expect(planTrackDateValues({ date: now })).toEqual({
      date: now,
      dateEnd: new Date(now.getTime() + 0.5 * HOUR),
      duration: 0.5,
    });
    expect(planTrackDateValues({ duration: 3.75 })).toEqual({
      date: null,
      dateEnd: null,
      duration: 3.75,
    });
    expect(planTrackDateValues({ duration: null, dateEnd: now })).toEqual({
      date: now,
      dateEnd: now,
      duration: 0,
    });
    expect(planTrackDateValues({ duration: 2.5, dateEnd: now })).toEqual({
      date: new Date(now.getTime() - 2.5 * HOUR),
      dateEnd: now,
      duration: 2.5,
    });
    expect(planTrackDateValues({ date: now, dateEnd: end, duration: 10 })).toEqual({
      date: now,
      dateEnd: end,
      duration: 6.25,
    });
  });
});

describe('track time data', () => {
  const empty = {
    isTrackLive: false,
    isTrackSoon: false,
    isTrackToday: false,
    isTrackUpcoming: false,
    isTrackDone: false,
    trackStartRelative: 0,
    trackStartRemaining: 0,
  };

  test('defaults without dates', () => {
    // test_website_event_track.py TestWebsiteEventTrack.test_compute_track_time_data
    expect(computeTrackTimeData({ now, date: null, dateEnd: null })).toEqual(empty);
  });

  test('live track', () => {
    const begin = new Date('2025-03-05T10:00:00Z');
    const result = computeTrackTimeData({
      now: new Date('2025-03-05T10:15:00Z'),
      date: begin,
      dateEnd: new Date('2025-03-05T11:00:00Z'),
    });
    expect(result).toMatchObject({
      isTrackLive: true,
      isTrackSoon: false,
      isTrackToday: true,
      isTrackUpcoming: false,
      isTrackDone: false,
      trackStartRelative: 900,
      trackStartRemaining: 0,
    });
  });

  test('soon is strictly less than 30 minutes before', () => {
    const begin = new Date('2025-03-05T10:00:00Z');
    const end = new Date('2025-03-05T11:00:00Z');
    expect(
      computeTrackTimeData({ now: new Date('2025-03-05T09:45:00Z'), date: begin, dateEnd: end }),
    ).toMatchObject({ isTrackSoon: true, isTrackUpcoming: true, trackStartRemaining: 900 });
    expect(
      computeTrackTimeData({ now: new Date('2025-03-05T09:30:00Z'), date: begin, dateEnd: end }),
    ).toMatchObject({ isTrackSoon: false, trackStartRemaining: 1800 });
  });

  test('done is an inclusive end', () => {
    const begin = new Date('2025-03-05T10:00:00Z');
    const end = new Date('2025-03-05T11:00:00Z');
    expect(computeTrackTimeData({ now: end, date: begin, dateEnd: end })).toMatchObject({
      isTrackDone: true,
      isTrackLive: false,
    });
  });
});

describe('CTA time data', () => {
  const date = new Date('2025-03-05T10:00:00Z');
  const dateEnd = new Date('2025-03-05T11:00:00Z');

  test('without CTA both values are false', () => {
    expect(
      computeCtaTimeData({ now: date, date, dateEnd, websiteCta: false, websiteCtaDelay: 0 }),
    ).toEqual({
      isWebsiteCtaLive: false,
      websiteCtaStartRemaining: 0,
    });
  });

  test('opens after the delay and closes at the end', () => {
    expect(
      computeCtaTimeData({
        now: new Date('2025-03-05T10:00:00Z'),
        date,
        dateEnd,
        websiteCta: true,
        websiteCtaDelay: 15,
      }),
    ).toEqual({ isWebsiteCtaLive: false, websiteCtaStartRemaining: 900 });
    expect(
      computeCtaTimeData({
        now: new Date('2025-03-05T10:15:00Z'),
        date,
        dateEnd,
        websiteCta: true,
        websiteCtaDelay: 15,
      }),
    ).toEqual({ isWebsiteCtaLive: true, websiteCtaStartRemaining: 0 });
    expect(
      computeCtaTimeData({
        now: new Date('2025-03-05T11:00:00Z'),
        date,
        dateEnd,
        websiteCta: true,
        websiteCtaDelay: 15,
      }),
    ).toEqual({ isWebsiteCtaLive: true, websiteCtaStartRemaining: 0 });
    expect(
      computeCtaTimeData({
        now: new Date('2025-03-05T11:00:01Z'),
        date,
        dateEnd,
        websiteCta: true,
        websiteCtaDelay: 15,
      }),
    ).toEqual({ isWebsiteCtaLive: false, websiteCtaStartRemaining: 0 });
  });
});

describe('one day', () => {
  // test_event_internals.py test_event_date_timezone: the same instants are one
  // day in Mexico and two in Brussels.
  const date = new Date('2020-01-31T14:30:00Z');
  const dateEnd = new Date('2020-02-01T02:00:00Z');
  test('reads both datetimes in the event timezone', () => {
    expect(computeTrackIsOneDay({ date, dateEnd, eventDateTz: 'America/Mexico_City' })).toBe(true);
    expect(computeTrackIsOneDay({ date, dateEnd, eventDateTz: 'Europe/Brussels' })).toBe(false);
    expect(computeTrackIsOneDay({ date: null, dateEnd, eventDateTz: 'UTC' })).toBe(false);
  });
});
