import { describe, expect, test } from 'bun:test';

import { channelInviteUrl, planChannelInvite, shouldSendInviteEmail, splitEmails } from '../index';

// Odoo 20 source: website_slides/wizard/slide_channel_invite.py:14,37-87.

describe('splitEmails (:14)', () => {
  test('semicolons, commas and newlines separate addresses', () => {
    expect(splitEmails('a@x;b@x,c@x\nd@x\r e@x')).toEqual(['a@x', 'b@x', 'c@x', 'd@x', ' e@x']);
  });
});

describe('channelInviteUrl (:37-41)', () => {
  test('the course page path', () => {
    expect(channelInviteUrl({ baseUrl: 'https://x', channelId: 3n })).toBe('https://x/slides/3');
  });
});

describe('shouldSendInviteEmail (:48-50)', () => {
  test('a non-public channel or an enroll mode sends an email', () => {
    expect(shouldSendInviteEmail({ channelVisibility: 'public', enrollMode: false })).toBe(false);
    expect(shouldSendInviteEmail({ channelVisibility: 'public', enrollMode: true })).toBe(true);
    expect(shouldSendInviteEmail({ channelVisibility: 'members', enrollMode: false })).toBe(true);
  });
});

describe('planChannelInvite (action_invite, :51-87)', () => {
  const base = {
    sendEmail: true,
    userEmail: 'sender@x',
    partnerIds: [1n, 2n, 3n],
    enrollMode: false,
    invitedPartnerIds: [2n],
  };

  test('without email nothing happens', () => {
    expect(planChannelInvite({ ...base, sendEmail: false })).toEqual({ kind: 'cancelled' });
  });

  test('the sender needs an email and a recipient', () => {
    expect(planChannelInvite({ ...base, userEmail: null })).toEqual({
      kind: 'error',
      message: "Unable to post message, please configure the sender's email address.",
    });
    expect(planChannelInvite({ ...base, partnerIds: [] })).toEqual({
      kind: 'error',
      message: 'Please select at least one recipient.',
    });
  });

  test('invite mode re-invites invited attendees and adds the others', () => {
    expect(planChannelInvite(base)).toEqual({
      kind: 'invite',
      reinvitePartnerIds: [2n],
      addPartnerIds: [1n, 3n],
      memberStatus: 'invited',
      stampInvitationDate: true,
    });
  });

  test('enroll mode adds everyone as joined', () => {
    expect(planChannelInvite({ ...base, enrollMode: true })).toEqual({
      kind: 'invite',
      reinvitePartnerIds: [],
      addPartnerIds: [1n, 2n, 3n],
      memberStatus: 'joined',
      stampInvitationDate: false,
    });
  });
});
