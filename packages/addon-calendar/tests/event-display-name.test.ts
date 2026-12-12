import { describe, expect, test } from 'bun:test';

import {
  checkPrivateEventConditions,
  computeEventDisplayName,
  type PrivateEventValues,
} from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee)
//   _check_private_event_conditions :1132-1161
//   _compute_display_name          :1163-1168

// The event of test_access_rights.py:45-90 (test_privacy): john organizes and
// creates it, george attends, raoul is an unrelated internal user.
const attendeeView: PrivateEventValues = {
  effectivePrivacy: 'private',
  isInternalUser: true,
  organizerId: 10,
  currentUserId: 20,
  createUid: 10,
  currentPartnerId: 200,
  partnerIds: [200],
  calendarAccessRole: null,
};

describe('checkPrivateEventConditions (:1132-1161)', () => {
  test('a public event is never private', () => {
    expect(checkPrivateEventConditions({ ...attendeeView, effectivePrivacy: 'public' })).toBe(
      false,
    );
  });

  test('an unrelated internal user sees a private event as private', () => {
    // test_access_rights.py:45-90: raoul reads display_name 'Busy';
    // test_access_rights.py:351-359 calls the check directly and expects true.
    expect(
      checkPrivateEventConditions({
        ...attendeeView,
        currentUserId: 30,
        currentPartnerId: 300,
        partnerIds: [200],
      }),
    ).toBe(true);
  });

  test('the organizer, creator and attendees can see it', () => {
    expect(checkPrivateEventConditions({ ...attendeeView, currentUserId: 10 })).toBe(false);
    expect(
      checkPrivateEventConditions({
        ...attendeeView,
        organizerId: 99,
        createUid: 20,
        currentPartnerId: 300,
        partnerIds: [],
      }),
    ).toBe(false);
    expect(checkPrivateEventConditions(attendeeView)).toBe(false);
  });

  test('confidential events are visible to internal users only', () => {
    const confidential = { ...attendeeView, effectivePrivacy: 'confidential' as const };
    expect(
      checkPrivateEventConditions({ ...confidential, currentUserId: 30, currentPartnerId: 300 }),
    ).toBe(false);
    expect(
      checkPrivateEventConditions({
        ...confidential,
        isInternalUser: false,
        currentUserId: 30,
        currentPartnerId: 300,
      }),
    ).toBe(true);
  });

  test('the calendar owner can see it', () => {
    expect(
      checkPrivateEventConditions({
        ...attendeeView,
        currentUserId: 30,
        currentPartnerId: 300,
        calendarAccessRole: 'owner',
      }),
    ).toBe(false);
  });

  test('members_only events are visible to calendar writers and owners', () => {
    const membersOnly = { ...attendeeView, effectivePrivacy: 'members_only' as const };
    expect(
      checkPrivateEventConditions({
        ...membersOnly,
        currentUserId: 30,
        currentPartnerId: 300,
        calendarAccessRole: 'writer',
      }),
    ).toBe(false);
    expect(
      checkPrivateEventConditions({
        ...membersOnly,
        currentUserId: 30,
        currentPartnerId: 300,
        calendarAccessRole: null,
      }),
    ).toBe(true);
  });
});

describe('computeEventDisplayName (:1163-1168)', () => {
  test('the name is kept when visible and replaced by Busy when hidden', () => {
    expect(computeEventDisplayName({ ...attendeeView, name: 'my private event' })).toBe(
      'my private event',
    );
    expect(
      computeEventDisplayName({
        ...attendeeView,
        currentUserId: 30,
        currentPartnerId: 300,
        partnerIds: [200],
        name: 'my private event',
      }),
    ).toBe('Busy');
  });
});
