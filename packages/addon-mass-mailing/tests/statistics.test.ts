import { describe, expect, test } from 'bun:test';

import {
  computeCampaignStatistics,
  computeClicksRatio,
  computeContactClicksRatio,
  computeContactStatistics,
  computeListPercentages,
  computeMailingStatistics,
  floatRound,
} from '../index';

describe('floatRound (odoo/tools/float_utils.py:121-... )', () => {
  test('rounds HALF-UP to the requested digits', () => {
    expect(floatRound(66.666666, 2)).toBe(66.67);
    expect(floatRound(2.675, 2)).toBe(2.68);
    expect(floatRound(1.005, 2)).toBe(1.01);
    expect(floatRound(0, 2)).toBe(0);
    expect(floatRound(-2.675, 2)).toBe(-2.68);
  });
});

describe('mailing.mailing._compute_statistics (mailing.py:324-369)', () => {
  test('A/B example 1: 10 opens over 15 traces is 66.67', () => {
    const stats = computeMailingStatistics({ sent: 5, open: 10 });
    expect(stats.expected).toBe(15);
    expect(stats.delivered).toBe(15);
    expect(stats.opened).toBe(10);
    expect(stats.openedRatio).toBe(66.67);
    expect(stats.receivedRatio).toBe(100);
  });

  test('A/B example 2: 15 opens over 30 traces is 50', () => {
    const stats = computeMailingStatistics({ sent: 15, open: 15 });
    expect(stats.openedRatio).toBe(50);
  });

  test('every KPI maps from its status (mailing.py:344-357)', () => {
    const stats = computeMailingStatistics({
      outgoing: 3,
      pending: 2,
      process: 1,
      sent: 4,
      open: 2,
      reply: 1,
      bounce: 2,
      error: 1,
      cancel: 1,
      linksClickDatetime: 5,
      sentDatetime: 4,
    });
    expect(stats.scheduled).toBe(3);
    expect(stats.pending).toBe(2);
    expect(stats.delivered).toBe(7);
    expect(stats.opened).toBe(3);
    expect(stats.replied).toBe(1);
    expect(stats.bounced).toBe(2);
    expect(stats.failed).toBe(3);
    expect(stats.clicked).toBe(5);
    expect(stats.sent).toBe(4);
    expect(stats.expected).toBe(17);
    expect(stats.canceled).toBe(1);
    expect(stats.canceledRatio).toBe(floatRound((100 * 1) / 17, 2));
    expect(stats.receivedRatio).toBe(floatRound((100 * 7) / 16, 2));
    expect(stats.openedRatio).toBe(floatRound((100 * 3) / 13, 2));
    expect(stats.repliedRatio).toBe(floatRound((100 * 1) / 13, 2));
    expect(stats.bouncedRatio).toBe(floatRound((100 * 2) / 15, 2));
  });

  test('zero counters still divide by one', () => {
    const stats = computeMailingStatistics({});
    expect(stats.expected).toBe(0);
    expect(stats.openedRatio).toBe(0);
    expect(stats.receivedRatio).toBe(0);
  });
});

describe('_compute_clicks_ratio (mailing.py:310-322)', () => {
  test('clicks over mails', () => {
    expect(computeClicksRatio(10, 3)).toBe(30);
    expect(computeClicksRatio(3, 1)).toBe(33.33);
    expect(computeClicksRatio(0, 3)).toBe(0);
  });
});

describe('utm.campaign._compute_statistics (utm_campaign.py:68-120)', () => {
  test('ratios from grouped counters', () => {
    expect(
      computeCampaignStatistics({
        expected: 10,
        sent: 8,
        delivered: 8,
        open: 4,
        reply: 2,
        bounce: 1,
        cancel: 0,
      }),
    ).toEqual({ receivedRatio: 70, openedRatio: 40, repliedRatio: 20, bouncedRatio: 10 });
  });

  test('no trace data leaves zeros', () => {
    expect(computeCampaignStatistics(null)).toEqual({
      receivedRatio: 0,
      openedRatio: 0,
      repliedRatio: 0,
      bouncedRatio: 0,
    });
  });
});

describe('mailing.contact._compute_statistics (mailing_contact.py:137-160)', () => {
  test('mailing_count is the delivered count (test_mailing_contact.py:39-49)', () => {
    expect(computeContactStatistics({ sent: 2 }).mailingCount).toBe(2);
    expect(computeContactStatistics({}).mailingCount).toBe(0);
  });

  test('ratios exclude cancels and errors like Odoo', () => {
    expect(computeContactStatistics({ sent: 2, open: 1, reply: 1, bounce: 1, cancel: 1 })).toEqual({
      mailingCount: 4,
      receivedRatio: 80,
      openedRatio: 50,
      repliedRatio: 25,
    });
  });

  test('clicks ratio divides by traces or one', () => {
    expect(computeContactClicksRatio(4, 2)).toBe(50);
    expect(computeContactClicksRatio(0, 2)).toBe(200);
  });
});

describe('mailing.list statistics percentages (mailing_list.py:95-111)', () => {
  test('shares of the contact count', () => {
    expect(
      computeListPercentages({
        contactCount: 4,
        contactCountOptOut: 1,
        contactCountBlacklisted: 1,
        bounceCount: 2,
      }),
    ).toEqual({ contactPctOptOut: 25, contactPctBlacklisted: 25, contactPctBounce: 50 });
  });

  test('an empty list has no percentages', () => {
    expect(
      computeListPercentages({
        contactCount: 0,
        contactCountOptOut: 1,
        contactCountBlacklisted: 1,
        bounceCount: 1,
      }),
    ).toEqual({ contactPctOptOut: 0, contactPctBlacklisted: 0, contactPctBounce: 0 });
  });
});
