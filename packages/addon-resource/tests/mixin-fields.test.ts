import { describe, expect, test } from 'bun:test';

import { computeMixinCompanyId, computeMixinResourceCalendarId, computeMixinTz } from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_mixin.py
//   company_id :17-20, resource_calendar_id :21-24, tz :25-27.
// The fields are related to resource_id (odoo/orm/fields.py:731-773), with a
// current-company default for company and calendar.
// Odoo case: addons/test_resource/tests/test_mixin.py:406 (writing the
// resource timezone shows on the mixin) and test_resource.py:31 (the mixin
// calendar is the resource calendar).

describe('computeMixinCompanyId (company_id, :17-20)', () => {
  test('the resource company wins', () => {
    expect(computeMixinCompanyId({ resourceCompanyId: 2n, currentCompanyId: 9n })).toBe(2n);
  });

  test('without resource the current company is the default', () => {
    expect(computeMixinCompanyId({ resourceCompanyId: null, currentCompanyId: 9n })).toBe(9n);
  });

  test('no company anywhere stays empty', () => {
    expect(computeMixinCompanyId({ resourceCompanyId: null, currentCompanyId: null })).toBeNull();
  });
});

describe('computeMixinResourceCalendarId (resource_calendar_id, :21-24)', () => {
  test('the resource calendar wins over the company default', () => {
    // test_resource.py:31: Jean's mixin calendar is Jean's calendar.
    expect(computeMixinResourceCalendarId({ resourceCalendarId: 5n, companyCalendarId: 7n })).toBe(
      5n,
    );
  });

  test('without resource calendar the company calendar is the default', () => {
    // :23: default=lambda self: self.env.company.resource_calendar_id.
    expect(
      computeMixinResourceCalendarId({ resourceCalendarId: null, companyCalendarId: 7n }),
    ).toBe(7n);
  });

  test('no calendar anywhere stays empty', () => {
    expect(
      computeMixinResourceCalendarId({ resourceCalendarId: null, companyCalendarId: null }),
    ).toBeNull();
  });
});

describe('computeMixinTz (tz, :25-27)', () => {
  test('the resource timezone wins', () => {
    expect(computeMixinTz({ resourceTz: 'Asia/Tokyo', fallbackTz: 'UTC' })).toBe('Asia/Tokyo');
  });

  test('the create-time fallback fills a missing resource timezone', () => {
    expect(computeMixinTz({ resourceTz: null, fallbackTz: 'Europe/Brussels' })).toBe(
      'Europe/Brussels',
    );
  });

  test('an empty resource timezone uses the fallback', () => {
    expect(computeMixinTz({ resourceTz: '', fallbackTz: 'UTC' })).toBe('UTC');
  });

  test('no timezone anywhere stays empty', () => {
    expect(computeMixinTz({ resourceTz: null, fallbackTz: null })).toBeNull();
  });
});
