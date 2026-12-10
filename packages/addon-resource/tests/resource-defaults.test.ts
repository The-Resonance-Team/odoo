import { describe, expect, test } from 'bun:test';

import {
  computeCompanyOnchangeCalendar,
  computeResourceCreateValues,
  computeResourceDefaultGetCalendar,
  computeResourceTzDefault,
  computeUserOnchangeTz,
} from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_resource.py
//   default_get :23-29, calendar_id :52-54, tz :62-64, create :77-87,
//   _onchange_company_id :100-107, _onchange_user_id :109-112.
// Odoo case: addons/resource/tests/test_resource_calendar.py:302-334 (a
// calendar follows its company's default working hours).

describe('computeResourceDefaultGetCalendar (default_get, :23-29)', () => {
  test('a provided calendar is kept', () => {
    expect(
      computeResourceDefaultGetCalendar({ calendarId: 3n, companyId: 2n, companyCalendarId: 7n }),
    ).toBe(3n);
  });

  test('a company fills a missing calendar', () => {
    expect(
      computeResourceDefaultGetCalendar({ calendarId: null, companyId: 2n, companyCalendarId: 7n }),
    ).toBe(7n);
  });

  test('without company nothing is filled', () => {
    expect(
      computeResourceDefaultGetCalendar({
        calendarId: null,
        companyId: null,
        companyCalendarId: 7n,
      }),
    ).toBeNull();
  });

  test('a company without calendar leaves it empty', () => {
    expect(
      computeResourceDefaultGetCalendar({
        calendarId: null,
        companyId: 2n,
        companyCalendarId: null,
      }),
    ).toBeNull();
  });
});

describe('computeResourceTzDefault (tz default, :62-64)', () => {
  test('the context timezone wins', () => {
    expect(computeResourceTzDefault('Asia/Tokyo', 'Europe/Brussels')).toBe('Asia/Tokyo');
  });

  test('the user timezone is the fallback', () => {
    expect(computeResourceTzDefault(null, 'Europe/Brussels')).toBe('Europe/Brussels');
  });

  test('UTC is the last fallback', () => {
    expect(computeResourceTzDefault(null, null)).toBe('UTC');
  });

  test('empty strings fall through', () => {
    // Python truthiness of ''.
    expect(computeResourceTzDefault('', 'Europe/Brussels')).toBe('Europe/Brussels');
    expect(computeResourceTzDefault('', '')).toBe('UTC');
  });
});

describe('computeResourceCreateValues (create, :77-87)', () => {
  const defaults = {
    companyCalendarId: 7n,
    userTz: 'Asia/Tokyo',
    companyTz: 'Europe/Brussels',
  };

  test('a company without a calendar key gets the company calendar', () => {
    expect(computeResourceCreateValues({ companyId: 2n }, defaults).calendarId).toBe(7n);
  });

  test('a present calendar key suppresses the company fallback', () => {
    // :80: `not 'calendar_id' in values` tests key presence.
    expect(
      computeResourceCreateValues({ companyId: 2n, calendarId: null }, defaults).calendarId,
    ).toBeNull();
    expect(
      computeResourceCreateValues({ companyId: 2n, calendarId: 5n }, defaults).calendarId,
    ).toBe(5n);
  });

  test('without company the calendar is untouched', () => {
    expect(computeResourceCreateValues({ userId: 10n }, defaults).calendarId).toBeUndefined();
  });

  test('the user timezone is preferred to the company one', () => {
    expect(computeResourceCreateValues({ companyId: 2n, userId: 10n }, defaults).tz).toBe(
      'Asia/Tokyo',
    );
  });

  test('the company timezone is the fallback', () => {
    expect(computeResourceCreateValues({ companyId: 2n }, { ...defaults, userTz: null }).tz).toBe(
      'Europe/Brussels',
    );
  });

  test('an empty timezone falls back, a set one is kept', () => {
    expect(computeResourceCreateValues({ tz: '' }, defaults).tz).toBe('Asia/Tokyo');
    expect(computeResourceCreateValues({ tz: 'UTC' }, defaults).tz).toBe('UTC');
  });

  test('no timezone anywhere stays unset', () => {
    expect(
      computeResourceCreateValues({}, { companyCalendarId: null, userTz: null, companyTz: null })
        .tz,
    ).toBeUndefined();
  });

  test('the input values are not mutated', () => {
    const values = { companyId: 2n };
    computeResourceCreateValues(values, defaults);
    expect(values).toEqual({ companyId: 2n });
  });
});

describe('computeCompanyOnchangeCalendar (_onchange_company_id, :100-107)', () => {
  const base = {
    companyId: 2n,
    currentCalendarId: 1n,
    defaultCalendarId: null,
    companyCalendarId: 7n,
  };

  test('the context default calendar wins', () => {
    expect(computeCompanyOnchangeCalendar({ ...base, defaultCalendarId: 4n })).toBe(4n);
  });

  test('the company calendar is the fallback', () => {
    expect(computeCompanyOnchangeCalendar(base)).toBe(7n);
  });

  test('without company the calendar is unchanged', () => {
    expect(computeCompanyOnchangeCalendar({ ...base, companyId: null })).toBe(1n);
  });

  test('a company without calendar clears it', () => {
    expect(computeCompanyOnchangeCalendar({ ...base, companyCalendarId: null })).toBeNull();
  });
});

describe('computeUserOnchangeTz (_onchange_user_id, :109-112)', () => {
  test('a user copies its timezone', () => {
    expect(computeUserOnchangeTz({ userId: 10n, userTz: 'Asia/Tokyo', currentTz: 'UTC' })).toBe(
      'Asia/Tokyo',
    );
  });

  test('a user without timezone clears it', () => {
    expect(computeUserOnchangeTz({ userId: 10n, userTz: null, currentTz: 'UTC' })).toBeNull();
  });

  test('without user the timezone is unchanged', () => {
    expect(computeUserOnchangeTz({ userId: null, userTz: null, currentTz: 'UTC' })).toBe('UTC');
  });
});
