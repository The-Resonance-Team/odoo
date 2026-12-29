import { describe, expect, test } from 'bun:test';

import {
  checkAutomaticEmailTime,
  computeSupplierAvailableOnDate,
  computeSupplierAvailableToday,
  computeSupplierDefaults,
  computeSupplierDisplayName,
  computeSupplierOrderDeadlinePassed,
  formatOdooDateTime,
  parseOdooDateTime,
  planSupplierCronSync,
  searchSupplierAvailableToday,
  WORK_WEEK,
  type SupplierCronSyncInput,
} from '../index';

// Odoo 20 source: addons/lunch/tests/test_supplier.py and common.py. The
// tests freeze time, so instants are built directly (pinned 67611077d3ee).

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe('display name (lunch_supplier._compute_display_name)', () => {
  test('appends the phone when set', () => {
    expect(computeSupplierDisplayName({ name: 'Pizza Inn', phone: null })).toBe('Pizza Inn');
    expect(computeSupplierDisplayName({ name: 'Pizza Inn', phone: '+32 2 000 00 00' })).toBe(
      'Pizza Inn +32 2 000 00 00',
    );
  });
});

describe('availability', () => {
  test('the recurrency end date is exclusive and the weekday must be on', () => {
    const values = { recurrencyEndDate: '2018-11-05', weekdays: WORK_WEEK };
    expect(computeSupplierAvailableOnDate(values, '2018-10-29')).toBe(true);
    expect(computeSupplierAvailableOnDate(values, '2018-11-05')).toBe(false);
    expect(
      computeSupplierAvailableOnDate({ ...values, recurrencyEndDate: null }, '2018-11-03'),
    ).toBe(false);
  });

  test('available today reads now in the supplier timezone (test_compute_available_today)', () => {
    const values = {
      timeZone: 'UTC',
      recurrencyEndDate: null,
      weekdays: WORK_WEEK,
    };
    expect(
      computeSupplierAvailableToday({ ...values, now: new Date(Date.UTC(2018, 9, 29, 1)) }),
    ).toBe(true);
    expect(
      computeSupplierAvailableToday({ ...values, now: new Date(Date.UTC(2018, 9, 29, 20)) }),
    ).toBe(true);
    expect(
      computeSupplierAvailableToday({ ...values, now: new Date(Date.UTC(2018, 10, 3, 3)) }),
    ).toBe(false);
    expect(
      computeSupplierAvailableToday({ ...values, now: new Date(Date.UTC(2018, 10, 3, 20)) }),
    ).toBe(false);
  });

  test('search returns the recurrency/weekday domain (test_search_available_today)', () => {
    expect(searchSupplierAvailableToday('=', [true], '2018-10-29')).toBeNull();
    expect(searchSupplierAvailableToday('in', [true], '2018-10-29')).toEqual([
      '&',
      '|',
      ['recurrency_end_date', '=', false],
      ['recurrency_end_date', '>', '2018-10-29'],
      ['mon', 'in', [true]],
    ]);
    expect(searchSupplierAvailableToday('not in', [true], '2018-11-03')).toEqual([
      '&',
      '|',
      ['recurrency_end_date', '=', false],
      ['recurrency_end_date', '<', '2018-11-03'],
      ['sat', 'not in', [true]],
    ]);
  });

  test('order deadline follows the automatic email time for mail suppliers', () => {
    const values = {
      today: '2018-10-29',
      timeZone: 'UTC',
      automaticEmailTime: 10,
      availableToday: true,
    };
    expect(
      computeSupplierOrderDeadlinePassed({
        ...values,
        now: new Date(Date.UTC(2018, 9, 29, 9)),
        sendBy: 'mail',
      }),
    ).toBe(false);
    expect(
      computeSupplierOrderDeadlinePassed({
        ...values,
        now: new Date(Date.UTC(2018, 9, 29, 11)),
        sendBy: 'mail',
      }),
    ).toBe(true);
    expect(
      computeSupplierOrderDeadlinePassed({
        ...values,
        availableToday: false,
        now: new Date(Date.UTC(2018, 9, 29, 9)),
        sendBy: 'mail',
      }),
    ).toBe(false);
    expect(
      computeSupplierOrderDeadlinePassed({
        ...values,
        now: new Date(Date.UTC(2018, 9, 29, 9)),
        sendBy: 'phone',
      }),
    ).toBe(false);
  });
});

describe('cron sync', () => {
  const NOW = new Date(Date.UTC(2021, 0, 29, 12, 20));
  const base: Omit<SupplierCronSyncInput, 'automaticEmailTime'> = {
    now: NOW,
    lastCall: null,
    timeZone: 'America/New_York',
    active: true,
    sendBy: 'mail',
    supplierName: 'Kothai',
    supplierId: 3,
  };

  test('create plans the next call and the code (test_cron_sync_create)', () => {
    const values = planSupplierCronSync({ ...base, automaticEmailTime: 10 });
    expect(values.nextCall).toBe('2021-01-29 15:00:00');
    expect(values.name).toBe('Lunch: send automatic email to Kothai');
    expect(values.code.split('\n').filter((line) => !line.trimStart().startsWith('#'))).toEqual([
      "env['lunch.supplier'].browse([3])._send_auto_email()",
    ]);
  });

  test('active requires an active mail supplier (test_cron_sync_active)', () => {
    expect(planSupplierCronSync({ ...base, active: false, automaticEmailTime: 10 }).active).toBe(
      false,
    );
    expect(planSupplierCronSync({ ...base, sendBy: 'phone', automaticEmailTime: 10 }).active).toBe(
      false,
    );
    expect(planSupplierCronSync({ ...base, sendBy: 'mail', automaticEmailTime: 10 }).active).toBe(
      true,
    );
  });

  test('nextcall moves with the email time and the last call (test_cron_sync_nextcall)', () => {
    const oldNextCall = parseOdooDateTime(
      planSupplierCronSync({ ...base, automaticEmailTime: 10 }).nextCall,
    );
    const minusFive = planSupplierCronSync({ ...base, automaticEmailTime: 5 });
    expect(minusFive.nextCall).toBe(
      formatOdooDateTime(new Date(oldNextCall.getTime() - 5 * HOUR + DAY)),
    );
    const lastCall = new Date(oldNextCall.getTime() - 5 * HOUR);
    const plusSeven = planSupplierCronSync({ ...base, lastCall, automaticEmailTime: 12 });
    expect(plusSeven.nextCall).toBe(
      formatOdooDateTime(new Date(oldNextCall.getTime() + DAY + 2 * HOUR)),
    );
    const minusOne = planSupplierCronSync({ ...base, lastCall, automaticEmailTime: 11 });
    expect(minusOne.nextCall).toBe(
      formatOdooDateTime(new Date(oldNextCall.getTime() + DAY + HOUR)),
    );
  });

  test('automatic_email_time must be between 0 and 24', () => {
    expect(checkAutomaticEmailTime(12)).toBeNull();
    expect(checkAutomaticEmailTime(-1)).toBe(
      'Automatic Email Sending Time should be between 0 and 24',
    );
  });
});

describe('defaults', () => {
  test('match the field declarations', () => {
    expect(computeSupplierDefaults(null)).toMatchObject({
      sendBy: 'phone',
      automaticEmailTime: 12,
      delivery: 'no_delivery',
      timeZone: 'UTC',
      active: true,
      toppingLabels: ['Extras', 'Beverages', 'Extra Label 3'],
      toppingQuantities: ['0_more', '0_more', '0_more'],
    });
    expect(computeSupplierDefaults('Europe/Brussels').timeZone).toBe('Europe/Brussels');
    expect(computeSupplierDefaults(null).weekdays.sat).toBe(false);
  });
});
