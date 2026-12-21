import { describe, expect, test } from 'bun:test';

import {
  canAddMembers,
  channelVisibilityDomain,
  enrollForVisibility,
  isChannelVisible,
  memberSearchDomain,
  membershipFlags,
  requestAccessDecision,
} from '../index';

// Odoo 20 source: website_slides/models/slide_channel.py:213-235,291-324,
// 787-794,898-912.

describe('enrollForVisibility (:213-215)', () => {
  test('members-only channels force the invitation policy', () => {
    expect(enrollForVisibility('members', 'public')).toBe('invite');
    expect(enrollForVisibility('members', 'invite')).toBe('invite');
  });

  test('other visibilities keep the current value', () => {
    expect(enrollForVisibility('public', 'public')).toBe('public');
    expect(enrollForVisibility('connected', 'invite')).toBe('invite');
    expect(enrollForVisibility('link', 'public')).toBe('public');
  });
});

describe('isChannelVisible (:219-226)', () => {
  test('a public channel is visible to everyone', () => {
    expect(isChannelVisible({ visibility: 'public', isMember: false, isPublicUser: true })).toBe(
      true,
    );
  });

  test('members see their channel whatever its visibility', () => {
    for (const visibility of ['public', 'connected', 'members', 'link']) {
      expect(isChannelVisible({ visibility, isMember: true, isPublicUser: false })).toBe(true);
    }
  });

  test('a connected channel needs a signed-in user', () => {
    expect(
      isChannelVisible({ visibility: 'connected', isMember: false, isPublicUser: false }),
    ).toBe(true);
    expect(isChannelVisible({ visibility: 'connected', isMember: false, isPublicUser: true })).toBe(
      false,
    );
  });

  test('a members-only or link channel is hidden from non-members', () => {
    expect(isChannelVisible({ visibility: 'members', isMember: false, isPublicUser: false })).toBe(
      false,
    );
    expect(isChannelVisible({ visibility: 'link', isMember: false, isPublicUser: false })).toBe(
      false,
    );
  });
});

describe('channelVisibilityDomain (:228-235)', () => {
  test('only the in operator is supported', () => {
    expect(
      channelVisibilityDomain({ operator: '=', isMember: true, isPublicUser: false }),
    ).toBeNull();
  });

  test('a public user searches public channels or memberships', () => {
    expect(channelVisibilityDomain({ operator: 'in', isMember: true, isPublicUser: true })).toEqual(
      ['|', ['is_member', '=', true], ['visibility', 'in', ['public']]],
    );
  });

  test('a signed-in user also searches connected channels', () => {
    expect(
      channelVisibilityDomain({ operator: 'in', isMember: false, isPublicUser: false }),
    ).toEqual(['|', ['is_member', '=', true], ['visibility', 'in', ['public', 'connected']]]);
  });
});

describe('membershipFlags (:291-307)', () => {
  test('a public user is never a member', () => {
    expect(membershipFlags({ isPublicUser: true, memberStatuses: ['joined'] })).toEqual({
      isMember: false,
      isMemberInvited: false,
    });
  });

  test('joined, ongoing and completed are members', () => {
    for (const status of ['joined', 'ongoing', 'completed'] as const) {
      expect(membershipFlags({ isPublicUser: false, memberStatuses: [status] })).toEqual({
        isMember: true,
        isMemberInvited: false,
      });
    }
  });

  test('an invited attendee is invited but not a member yet', () => {
    expect(membershipFlags({ isPublicUser: false, memberStatuses: ['invited'] })).toEqual({
      isMember: false,
      isMemberInvited: true,
    });
  });

  test('no membership is neither', () => {
    expect(membershipFlags({ isPublicUser: false, memberStatuses: [] })).toEqual({
      isMember: false,
      isMemberInvited: false,
    });
  });
});

describe('memberSearchDomain (:309-324)', () => {
  test('the channel ids become an id domain', () => {
    expect(memberSearchDomain({ operator: 'in', invited: false, channelIds: [1n, 2n] })).toEqual([
      ['id', 'in', [1n, 2n]],
    ]);
  });

  test('other operators are not supported', () => {
    expect(memberSearchDomain({ operator: 'not in', invited: false, channelIds: [1n] })).toBeNull();
  });
});

describe('requestAccessDecision (:898-912)', () => {
  const base = {
    isPublicUser: false,
    isPublished: true,
    isMember: false,
    enroll: 'public',
    hasCreatedActivity: false,
  };

  test('a public user must sign in', () => {
    expect(requestAccessDecision({ ...base, isPublicUser: true })).toEqual({
      error: 'You have to sign in before',
    });
  });

  test('an unpublished course cannot be joined', () => {
    expect(requestAccessDecision({ ...base, isPublished: false })).toEqual({
      error: 'Course not published yet',
    });
  });

  test('a member needs nothing', () => {
    expect(requestAccessDecision({ ...base, isMember: true })).toEqual({ error: 'Already member' });
  });

  test('an invite-only course requests access once', () => {
    expect(requestAccessDecision({ ...base, enroll: 'invite' })).toEqual({
      error: 'Already Requested',
    });
    expect(requestAccessDecision({ ...base, enroll: 'invite', hasCreatedActivity: true })).toEqual({
      done: true,
    });
  });

  test('an open course enrolls directly', () => {
    expect(requestAccessDecision(base)).toEqual({ done: false });
  });
});

describe('canAddMembers (:787-794)', () => {
  test('an open course accepts members', () => {
    expect(canAddMembers({ enroll: 'public', hasWriteAccess: false })).toBe(true);
  });

  test('a controlled course needs write access', () => {
    expect(canAddMembers({ enroll: 'invite', hasWriteAccess: false })).toBe(false);
    expect(canAddMembers({ enroll: 'invite', hasWriteAccess: true })).toBe(true);
  });
});
