// Ports of the mail.group decisions. Source: mail_group.py:40-229, 251-268,
// 536-554. Expected values are transcribed from the source; the moderator
// email case is Odoo's test_constraint_valid_email
// (tests/test_mail_group.py:31-43).
import { describe, expect, test } from 'bun:test';

import {
  ACCESS_MODES,
  ALIAS_ERROR_MEMBERS_RESTRICTED,
  aliasContactForAccessMode,
  checkAliasSenderAccess,
  computeCanManageGroup,
  computeIsMember,
  computeIsModerator,
  moderatorIdsAfterModerationChange,
  planAliasContactDefault,
  shouldBounceClosedGroup,
  validateGroup,
} from '../index';

describe('access mode defaults and onchanges (mail_group.py:40-45, 192-204)', () => {
  test('the access mode selections', () => {
    expect(ACCESS_MODES).toEqual({
      public: 'Everyone',
      members: 'Members only',
      groups: 'Selected group of users',
    });
  });

  test('alias contact follows the access mode', () => {
    expect(aliasContactForAccessMode('public')).toBe('everyone');
    expect(aliasContactForAccessMode('members')).toBe('followers');
    expect(aliasContactForAccessMode('groups')).toBe('followers');
  });

  test('default_get only fills a requested, empty alias_contact', () => {
    expect(planAliasContactDefault(['alias_contact'], { accessMode: 'public' })).toEqual({
      aliasContact: 'everyone',
    });
    expect(planAliasContactDefault(['alias_contact'], { accessMode: 'members' })).toEqual({
      aliasContact: 'followers',
    });
    expect(
      planAliasContactDefault(['alias_contact'], {
        aliasContact: 'partners',
        accessMode: 'public',
      }),
    ).toEqual({});
    expect(planAliasContactDefault(['name'], { accessMode: 'public' })).toEqual({});
  });

  test('enabling moderation adds the current user as moderator', () => {
    expect(moderatorIdsAfterModerationChange(true, [4], 9)).toEqual([4, 9]);
    expect(moderatorIdsAfterModerationChange(true, [4, 9], 9)).toEqual([4, 9]);
    expect(moderatorIdsAfterModerationChange(false, [4], 9)).toEqual([4]);
  });
});

describe('mail.group constraints (mail_group.py:206-229)', () => {
  test('moderators must have an email (test_constraint_valid_email)', () => {
    expect(validateGroup({ moderators: [{ email: 'm@x.com' }, { email: false }] })).toEqual([
      'Moderators must have an email address.',
    ]);
  });

  test('notification and guidelines messages are required with their flag', () => {
    expect(validateGroup({ moderationNotify: true, moderationNotifyMsg: '' })).toEqual([
      'The notification message is missing.',
    ]);
    expect(validateGroup({ moderationGuidelines: true })).toEqual([
      'The guidelines description is missing.',
    ]);
  });

  test('a moderated group needs moderators and groups privacy a group', () => {
    expect(validateGroup({ moderation: true })).toEqual(['Moderated group must have moderators.']);
    expect(validateGroup({ accessMode: 'groups' })).toEqual(['The "Authorized Group" is missing.']);
  });

  test('a complete group has no error', () => {
    expect(
      validateGroup({
        moderators: [{ email: 'm@x.com' }],
        moderation: true,
        moderationNotify: true,
        moderationNotifyMsg: '<p>wait</p>',
        moderationGuidelines: true,
        moderationGuidelinesMsg: '<p>rules</p>',
        accessMode: 'groups',
        accessGroupId: 1,
      }),
    ).toEqual([]);
  });
});

describe('access computes (mail_group.py:144-190)', () => {
  test('the public user is never a member', () => {
    expect(computeIsMember(true, [1, 2], [1])).toEqual([false, false]);
  });

  test('member groups are flagged', () => {
    expect(computeIsMember(false, [1, 2], [2])).toEqual([false, true]);
  });

  test('moderator and manage flags', () => {
    expect(computeIsModerator(5, [4, 5])).toBe(true);
    expect(computeIsModerator(6, [4, 5])).toBe(false);
    expect(computeCanManageGroup(false, true)).toBe(true);
    expect(computeCanManageGroup(true, false)).toBe(true);
    expect(computeCanManageGroup(false, false)).toBe(false);
  });
});

describe('_alias_get_error (mail_group.py:251-268)', () => {
  test('groups privacy requires the sender in the access group', () => {
    expect(
      checkAliasSenderAccess({
        accessMode: 'groups',
        emailHasAccessGroup: false,
        memberExists: true,
      }),
    ).toEqual({
      code: ALIAS_ERROR_MEMBERS_RESTRICTED,
      message: 'Only selected groups of users can send email to the mailing list.',
    });
    expect(
      checkAliasSenderAccess({
        accessMode: 'groups',
        emailHasAccessGroup: true,
        memberExists: false,
      }),
    ).toBeNull();
  });

  test('members privacy requires a member', () => {
    expect(
      checkAliasSenderAccess({
        accessMode: 'members',
        emailHasAccessGroup: false,
        memberExists: false,
      }),
    ).toEqual({
      code: ALIAS_ERROR_MEMBERS_RESTRICTED,
      message: 'Only members can send email to the mailing list.',
    });
    expect(
      checkAliasSenderAccess({
        accessMode: 'members',
        emailHasAccessGroup: false,
        memberExists: true,
      }),
    ).toBeNull();
  });

  test('public groups accept everyone', () => {
    expect(
      checkAliasSenderAccess({
        accessMode: 'public',
        emailHasAccessGroup: false,
        memberExists: false,
      }),
    ).toBeNull();
  });
});

describe('_routing_check_route (mail_group.py:536-554)', () => {
  test('only a closed mail.group bounces', () => {
    expect(shouldBounceClosedGroup('mail.group', true)).toBe(true);
    expect(shouldBounceClosedGroup('mail.group', false)).toBe(false);
    expect(shouldBounceClosedGroup('mail.thread', true)).toBe(false);
  });
});
