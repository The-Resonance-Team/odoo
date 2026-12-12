import { describe, expect, test } from 'bun:test';

import {
  buildExecuteDomain,
  computeMailRegistrationScheduledDate,
  getSkipDomain,
  planExecuteOnRegistrations,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_mail_registration.py
// (pinned 67611077d3ee)
//   _compute_scheduled_date   :22-28
//   execute                   :30-33
//   _execute_on_registrations :35-47
//   _get_skip_domain          :49-56
// Odoo case: odoo-old/addons/event/tests/test_event_mail_schedule.py
//   test_event_mail_schedule :153-434 (scheduled dates and sent markers)

const dt = (iso: string): Date => new Date(iso);
const now = dt('2021-03-20T14:30:15Z');

describe('computeMailRegistrationScheduledDate (:22-28)', () => {
  test('the creation date plus the unsigned interval', () => {
    // test_event_mail_schedule:153-434: after_sub now is scheduled at
    // create_date to the second, hours at +1h.
    expect(
      computeMailRegistrationScheduledDate({
        registrationCreateDate: dt('2021-03-20T14:30:15.123456Z'),
        intervalUnit: 'now',
        intervalNbr: 1,
      }),
    ).toEqual(now);
    expect(
      computeMailRegistrationScheduledDate({
        registrationCreateDate: now,
        intervalUnit: 'hours',
        intervalNbr: 1,
      }),
    ).toEqual(dt('2021-03-20T15:30:15Z'));
  });

  test('no registration gives Odoo False', () => {
    expect(
      computeMailRegistrationScheduledDate({
        registrationCreateDate: null,
        intervalUnit: 'hours',
        intervalNbr: 1,
      }),
    ).toBeNull();
  });
});

describe('getSkipDomain and buildExecuteDomain (:30-33, :49-56)', () => {
  test('unsent, dated, due mail registrations', () => {
    expect(getSkipDomain(now)).toEqual([
      ['mail_sent', '=', false],
      ['scheduled_date', '!=', false],
      ['scheduled_date', '<=', now],
    ]);
  });

  test('execute only contacts confirmed registrations', () => {
    expect(buildExecuteDomain(now)).toEqual([
      ['mail_sent', '=', false],
      ['scheduled_date', '!=', false],
      ['scheduled_date', '<=', now],
      ['registration_id.state', 'in', ['open', 'done']],
    ]);
  });
});

describe('planExecuteOnRegistrations (:35-47)', () => {
  test('mail rows are grouped per scheduler and all are marked sent', () => {
    const rows = [
      { id: 1, schedulerId: 10, notificationType: 'mail' as const, registrationId: 101 },
      { id: 2, schedulerId: 20, notificationType: 'mail' as const, registrationId: 102 },
      { id: 3, schedulerId: 10, notificationType: 'mail' as const, registrationId: 103 },
    ];
    expect(planExecuteOnRegistrations(rows)).toEqual({
      sends: [
        { schedulerId: 10, registrationIds: [101, 103] },
        { schedulerId: 20, registrationIds: [102] },
      ],
      sentMailIds: [1, 2, 3],
    });
  });

  test('no row leaves the plan empty', () => {
    expect(planExecuteOnRegistrations([])).toEqual({ sends: [], sentMailIds: [] });
  });
});
