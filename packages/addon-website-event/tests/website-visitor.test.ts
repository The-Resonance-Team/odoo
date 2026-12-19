import { describe, expect, test } from 'bun:test';

import {
  computeEmailPhone,
  computeEventRegisteredIds,
  computeEventRegistrationCount,
  computeEventStatistics,
  computeVisitorDisplayName,
  inactiveVisitorsDomain,
  planVisitorMerge,
  searchEventRegisteredIds,
  UnsupportedVisitorSearchError,
  type VisitorRegistrationRef,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event/models/website_visitor.py:34-106
// (pinned 67611077d3ee).
// Odoo tests: test_event_visitor.py.

const registration = (
  id: bigint,
  values: Partial<VisitorRegistrationRef> = {},
): VisitorRegistrationRef => ({
  id,
  name: null,
  email: null,
  phone: null,
  eventId: 1n,
  createDate: null,
  partnerId: null,
  ...values,
});

describe('computeVisitorDisplayName (:41-48)', () => {
  // event.registration is ordered id desc, so the last record has the lowest id.
  test('an anonymous visitor takes its last registration name', () => {
    expect(
      computeVisitorDisplayName({
        partnerId: null,
        registrations: [registration(5n, { name: 'Newest' }), registration(2n, { name: 'Oldest' })],
        baseDisplayName: 'Website Visitor #1',
      }),
    ).toBe('Oldest');
  });

  test('a partner visitor keeps the base name, and an empty registration falls back', () => {
    expect(
      computeVisitorDisplayName({
        partnerId: 4n,
        registrations: [registration(2n, { name: 'Attendee' })],
        baseDisplayName: 'Partner Name',
      }),
    ).toBe('Partner Name');
    expect(
      computeVisitorDisplayName({
        partnerId: null,
        registrations: [registration(2n, { name: '' })],
        baseDisplayName: 'Website Visitor #1',
      }),
    ).toBe('Website Visitor #1');
    expect(
      computeVisitorDisplayName({
        partnerId: null,
        registrations: [registration(2n, { name: '' })],
        baseDisplayName: '',
      }),
    ).toBe('');
  });
});

describe('registration statistics (:34-57)', () => {
  test('the event ids and count come from the read_group mapping', () => {
    expect(computeEventStatistics({ eventIds: [1n, 2n], count: 3 })).toEqual({
      eventIds: [1n, 2n],
      visitorEventCount: 3,
    });
  });

  test('a missing registration count is zero', () => {
    expect([...computeEventRegistrationCount(new Map([[1n, 2]]), [1n, 2n])]).toEqual([
      [1n, 2],
      [2n, 0],
    ]);
  });

  test('registered event ids are distinct and ordered', () => {
    expect(
      computeEventRegisteredIds([
        registration(1n, { eventId: 3n }),
        registration(2n, { eventId: 1n }),
        registration(3n, { eventId: 3n }),
      ]),
    ).toEqual([1n, 3n]);
  });
});

describe('computeEmailPhone (:59-68)', () => {
  test('a missing email or mobile is taken from the first registration', () => {
    expect(
      computeEmailPhone({
        email: null,
        mobile: '0499',
        registrations: [
          registration(3n, {
            createDate: new Date('2020-01-02T00:00:00Z'),
            email: 'second@x',
            phone: '2',
          }),
          registration(2n, {
            createDate: new Date('2020-01-01T00:00:00Z'),
            email: 'first@x',
            phone: '1',
          }),
        ],
      }),
    ).toEqual({ email: 'first@x', mobile: '0499' });
  });

  test('existing values are kept', () => {
    expect(
      computeEmailPhone({
        email: 'kept@x',
        mobile: 'kept',
        registrations: [registration(1n, { email: 'other@x', phone: 'other' })],
      }),
    ).toEqual({ email: 'kept@x', mobile: 'kept' });
  });
});

describe('searchEventRegisteredIds (:78-93)', () => {
  test('unsupported operators raise the Odoo UserError text', () => {
    for (const operator of ['not in', 'not any']) {
      expect(() => searchEventRegisteredIds(operator, [1n])).toThrow(UnsupportedVisitorSearchError);
      expect(() => searchEventRegisteredIds(operator, [1n])).toThrow(
        "Unsupported 'Not In' operation on visitors registrations",
      );
    }
  });

  test('the domain is the visitor ids of the matching registrations', () => {
    expect(searchEventRegisteredIds('in', [3n, 4n])).toEqual([['id', 'in', [3n, 4n]]]);
  });
});

describe('inactiveVisitorsDomain (:95-97)', () => {
  test('registered visitors are excluded from the cleanup', () => {
    const base = [['last_connection_datetime', '<', new Date('2020-01-01T00:00:00Z')]] as const;
    expect(inactiveVisitorsDomain(base)).toEqual([
      '&',
      ...base,
      ['event_registration_ids', '=', false],
    ]);
    expect(inactiveVisitorsDomain([])).toEqual([['event_registration_ids', '=', false]]);
  });
});

describe('planVisitorMerge (:99-106)', () => {
  test('relinks registrations and fills a missing partner', () => {
    expect(
      planVisitorMerge({
        registrations: [
          { id: 1n, partnerId: null },
          { id: 2n, partnerId: 9n },
        ],
        targetVisitorId: 7n,
        targetPartnerId: 4n,
      }),
    ).toEqual({
      registrationUpdates: [
        { id: 1n, visitorId: 7n, partnerId: 4n },
        { id: 2n, visitorId: 7n, partnerId: 9n },
      ],
    });
  });
});
