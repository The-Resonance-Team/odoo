// Ports of the mail.group.member computes and the membership helpers.
// Sources: mail_group_member.py:30-41 and mail_group.py:572-619, 715-775;
// the find-member scenario is Odoo's test_find_member
// (tests/test_mail_group.py:84-134).
import { describe, expect, test } from 'bun:test';

import {
  computeEmailNormalized,
  computeMemberEmail,
  findMember,
  findMembers,
  guidelineSendError,
  planJoinGroup,
  planLeaveGroup,
  selectGuidelineMembers,
} from '../index';
import type { MemberLike } from '../index';

const EMAIL = 'member_1@test.com';

function member(id: number, partnerId: number | null, groupId = 1): MemberLike {
  return { id, groupId, partnerId, emailNormalized: EMAIL };
}

const member1 = member(1, null);
const member2 = member(2, 20);
const member3 = member(3, 30);

describe('_find_member priority (test_mail_group.py:84-134)', () => {
  test('without a partner the member without partner wins', () => {
    expect(findMembers(EMAIL, null, [member1, member2, member3]).get(1)).toEqual(member1);
    expect(findMember(EMAIL, null, [member1, member2, member3])).toEqual(member1);
  });

  test('with a partner the member of that partner wins', () => {
    expect(findMembers(EMAIL, 20, [member1, member2, member3]).get(1)).toEqual(member2);
    expect(findMembers(EMAIL, 30, [member1, member2, member3]).get(1)).toEqual(member3);
  });

  test('a removed partner falls back to the member without partner', () => {
    expect(findMember(EMAIL, 20, [member1, member3])).toEqual(member1);
  });

  test('no member when the only match has another partner', () => {
    expect(findMember(EMAIL, 20, [member3])).toBeNull();
  });

  test('no email matches nobody', () => {
    expect(findMember('', null, [member1])).toBeNull();
    expect(findMembers('', null, [member1]).size).toBe(0);
  });

  test('the selection is kept per group', () => {
    const otherGroup = member(4, null, 2);
    const result = findMembers(EMAIL, null, [member1, otherGroup]);
    expect(result.get(1)).toEqual(member1);
    expect(result.get(2)).toEqual(otherGroup);
  });
});

describe('_compute_email and _compute_email_normalized (mail_group_member.py:30-41)', () => {
  test('a partner email wins over the stored email', () => {
    expect(computeMemberEmail({ partnerId: 5, partnerEmail: 'p@x.com', email: 'old@x.com' })).toBe(
      'p@x.com',
    );
  });

  test('a partner without email clears it', () => {
    expect(computeMemberEmail({ partnerId: 5, partnerEmail: false, email: 'old@x.com' })).toBe(
      false,
    );
  });

  test('without partner the email is kept, empty becomes false', () => {
    expect(computeMemberEmail({ email: 'e@x.com' })).toBe('e@x.com');
    expect(computeMemberEmail({ email: '' })).toBe(false);
  });

  test('email_normalized is the normalized email', () => {
    expect(computeEmailNormalized('"Member 1" <member_1@test.com>')).toBe(EMAIL);
    expect(computeEmailNormalized('Alice')).toBe(false);
  });
});

describe('_join_group and _leave_group (mail_group.py:572-619)', () => {
  test('an existing member is updated with the partner email', () => {
    expect(
      planJoinGroup({
        email: '"Jack" <jack@test.com>',
        partnerId: 7,
        partnerExists: true,
        partnerEmail: 'portal@test.com',
        existingMemberId: 3,
      }),
    ).toEqual({ kind: 'update', memberId: 3, email: 'portal@test.com', partnerId: 7 });
  });

  test('a new member is created and receives the guidelines', () => {
    expect(planJoinGroup({ email: '"Jack" <jack@test.com>', moderationGuidelines: true })).toEqual({
      kind: 'create',
      email: '"Jack" <jack@test.com>',
      partnerId: null,
      sendGuidelines: true,
    });
  });

  test('a missing partner is an error', () => {
    expect(planJoinGroup({ partnerId: 99, partnerExists: false })).toEqual({
      kind: 'error',
      message: 'The partner can not be found.',
    });
  });

  test('all_members removes every row of the normalized email', () => {
    const duplicate = member(4, 40);
    expect(
      planLeaveGroup({
        email: '"Member" <MEMBER_1@test.com>',
        allMembers: true,
        members: [member1, member2, duplicate],
      }),
    ).toEqual([1, 2, 4]);
  });

  test('otherwise the best member is removed', () => {
    expect(planLeaveGroup({ email: EMAIL, members: [member1, member2] })).toEqual([1]);
    expect(planLeaveGroup({ email: EMAIL, partnerId: 20, members: [member1, member2] })).toEqual([
      2,
    ]);
    expect(planLeaveGroup({ email: 'unknown@test.com', members: [member1] })).toEqual([]);
  });
});

describe('action_send_guidelines (mail_group.py:371-408)', () => {
  test('the guards are checked in order', () => {
    const base = {
      isAdmin: false,
      isModerator: false,
      guidelinesMessage: '<p>rules</p>',
      isClosed: false,
      templateExists: true,
    };
    expect(guidelineSendError(base)).toBe(
      'Only an administrator or a moderator can send guidelines to group members.',
    );
    expect(guidelineSendError({ ...base, isModerator: true, guidelinesMessage: '' })).toBe(
      'The guidelines description is empty.',
    );
    expect(guidelineSendError({ ...base, isAdmin: true, isClosed: true })).toBe(
      'You can not send guidelines for a closed group.',
    );
    expect(guidelineSendError({ ...base, isAdmin: true, templateExists: false })).toBe(
      'Template "mail_group.mail_template_guidelines" was not found. No email has been sent. Please contact an administrator to fix this issue.',
    );
    expect(guidelineSendError({ ...base, isAdmin: true })).toBeNull();
  });

  test('banned members are filtered (test_moderation_send_guidelines)', () => {
    const members = [
      { id: 1, email: '"Member 1" <member_1@test.com>' },
      { id: 2, email: 'member_2@test.com' },
      { id: 3, email: '"Banned Member" <banned_member@test.com>' },
      { id: 4, email: 'employee_4@test.com' },
    ];
    expect(
      selectGuidelineMembers(members, ['banned_member@test.com']).map((member) => member.id),
    ).toEqual([1, 2, 4]);
  });
});
