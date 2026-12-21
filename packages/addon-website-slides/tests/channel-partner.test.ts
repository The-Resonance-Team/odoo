import { describe, expect, test } from 'bun:test';

import {
  completionDate,
  completionKarmaPlan,
  invitationLink,
  isExpiredInvitation,
  nextSlideId,
  recomputeCompletion,
  subtractMonths,
} from '../index';

// Odoo 20 source: website_slides/models/slide_channel_partner.py:50-201,
// 268-281. Odoo cases: tests/test_attendee.py, test_statistics.py
// (test_channel_user_statistics), test_gamification_karma.py.

describe('completionDate (:50-60)', () => {
  const now = new Date('2026-12-20T12:00:00Z');

  test('completing stamps the date and leaving completed clears it', () => {
    expect(completionDate({ completionDate: null, memberStatus: 'completed', now })).toBe(now);
    expect(completionDate({ completionDate: null, memberStatus: 'joined', now })).toBeNull();
    expect(completionDate({ completionDate: now, memberStatus: 'ongoing', now })).toBeNull();
  });

  test('an existing date is kept while completed', () => {
    const date = new Date('2026-11-01T00:00:00Z');
    expect(completionDate({ completionDate: date, memberStatus: 'completed', now })).toBe(date);
  });
});

describe('invitationLink (:63-68)', () => {
  test('the partner and hash are query parameters', () => {
    expect(
      invitationLink({ baseUrl: 'https://x', channelId: 1n, partnerId: 2n, hash: 'abc' }),
    ).toBe('https://x/slides/1/invite?invite_partner_id=2&invite_hash=abc');
  });
});

describe('recomputeCompletion (:106-156)', () => {
  test('completed and invited attendees are untouched', () => {
    const base = { completion: 0, completedSlidesCount: 0, totalSlides: 3, channelActive: true };
    expect(recomputeCompletion({ ...base, memberStatus: 'completed' })).toBeNull();
    expect(recomputeCompletion({ ...base, memberStatus: 'invited' })).toBeNull();
  });

  test('the percentage uses Python rounding and drives the status', () => {
    expect(
      recomputeCompletion({
        memberStatus: 'joined',
        completion: 0,
        completedSlidesCount: 1,
        totalSlides: 8,
        channelActive: true,
      }),
    ).toEqual({
      completion: 12,
      completedSlidesCount: 1,
      memberStatus: 'ongoing',
      completedNow: false,
      uncompletedNow: false,
    });
    expect(
      recomputeCompletion({
        memberStatus: 'ongoing',
        completion: 50,
        completedSlidesCount: 0,
        totalSlides: 8,
        channelActive: true,
      }),
    ).toEqual({
      completion: 0,
      completedSlidesCount: 0,
      memberStatus: 'joined',
      completedNow: false,
      uncompletedNow: false,
    });
  });

  test('reaching the total completes and reports it', () => {
    expect(
      recomputeCompletion({
        memberStatus: 'ongoing',
        completion: 50,
        completedSlidesCount: 8,
        totalSlides: 8,
        channelActive: true,
      }),
    ).toEqual({
      completion: 100,
      completedSlidesCount: 8,
      memberStatus: 'completed',
      completedNow: true,
      uncompletedNow: false,
    });
  });

  test('dropping below a finished course reports the uncompletion', () => {
    expect(
      recomputeCompletion({
        memberStatus: 'ongoing',
        completion: 100,
        completedSlidesCount: 7,
        totalSlides: 8,
        channelActive: true,
      }),
    ).toEqual({
      completion: 88,
      completedSlidesCount: 7,
      memberStatus: 'ongoing',
      completedNow: false,
      uncompletedNow: true,
    });
  });

  test('an archived channel updates the percentage but not the status', () => {
    expect(
      recomputeCompletion({
        memberStatus: 'joined',
        completion: 0,
        completedSlidesCount: 8,
        totalSlides: 8,
        channelActive: false,
      }),
    ).toEqual({
      completion: 100,
      completedSlidesCount: 8,
      memberStatus: 'joined',
      completedNow: false,
      uncompletedNow: false,
    });
  });
});

describe('nextSlideId (:70-104)', () => {
  const slide = { isPublished: true, active: true, isCategory: false };
  const slides = [
    { ...slide, id: 2n, sequence: 1 },
    { ...slide, id: 1n, sequence: 1 },
    { ...slide, id: 3n, sequence: 0 },
    { ...slide, id: 4n, sequence: 2, isCategory: true },
    { ...slide, id: 5n, sequence: 3, isPublished: false },
    { ...slide, id: 6n, sequence: 3, active: false },
  ];

  test('the first published active incomplete slide by sequence then id', () => {
    expect(nextSlideId({ slides, completedSlideIds: [3n] })).toBe(1n);
    expect(nextSlideId({ slides, completedSlideIds: [3n, 1n] })).toBe(2n);
  });

  test('nothing left is no slide', () => {
    expect(nextSlideId({ slides, completedSlideIds: [3n, 1n, 2n] })).toBeNull();
  });
});

describe('subtractMonths', () => {
  test('the day is clamped to the last day of the target month', () => {
    expect(subtractMonths(new Date('2026-01-31T00:00:00Z'), 1)).toEqual(
      new Date('2025-12-31T00:00:00Z'),
    );
    expect(subtractMonths(new Date('2026-03-31T00:00:00Z'), 1)).toEqual(
      new Date('2026-02-28T00:00:00Z'),
    );
    expect(subtractMonths(new Date('2026-12-20T12:00:00Z'), 3)).toEqual(
      new Date('2026-09-20T12:00:00Z'),
    );
  });
});

describe('isExpiredInvitation (:268-281)', () => {
  const now = new Date('2026-12-20T00:00:00Z');

  test('an old or missing invitation of an incomplete invited attendee expires', () => {
    expect(
      isExpiredInvitation({
        memberStatus: 'invited',
        completion: 0,
        lastInvitationDate: null,
        now,
      }),
    ).toBe(true);
    expect(
      isExpiredInvitation({
        memberStatus: 'invited',
        completion: 0,
        lastInvitationDate: new Date('2026-08-01T00:00:00Z'),
        now,
      }),
    ).toBe(true);
  });

  test('a recent invitation, a completion or another status does not expire', () => {
    expect(
      isExpiredInvitation({
        memberStatus: 'invited',
        completion: 0,
        lastInvitationDate: new Date('2026-12-01T00:00:00Z'),
        now,
      }),
    ).toBe(false);
    expect(
      isExpiredInvitation({
        memberStatus: 'invited',
        completion: 20,
        lastInvitationDate: null,
        now,
      }),
    ).toBe(false);
    expect(
      isExpiredInvitation({ memberStatus: 'joined', completion: 0, lastInvitationDate: null, now }),
    ).toBe(false);
  });
});

describe('completionKarmaPlan (:179-201)', () => {
  const channels = [
    { channelId: 1n, karmaGenChannelFinish: 100, userIds: [10n, 11n] },
    { channelId: 2n, karmaGenChannelFinish: 0, userIds: [10n] },
  ];

  test('every user of the channel earns the finishing karma', () => {
    expect(completionKarmaPlan({ channels, completed: true })).toEqual([
      { userId: 10n, gain: 100, sourceChannelId: 1n, reason: 'Course Finished' },
      { userId: 11n, gain: 100, sourceChannelId: 1n, reason: 'Course Finished' },
    ]);
  });

  test('uncompleting removes it, a zero karma channel gives nothing', () => {
    expect(completionKarmaPlan({ channels, completed: false })).toEqual([
      { userId: 10n, gain: -100, sourceChannelId: 1n, reason: 'Course Set Uncompleted' },
      { userId: 11n, gain: -100, sourceChannelId: 1n, reason: 'Course Set Uncompleted' },
    ]);
    expect(completionKarmaPlan({ channels: [channels[1]!], completed: true })).toEqual([]);
  });
});
