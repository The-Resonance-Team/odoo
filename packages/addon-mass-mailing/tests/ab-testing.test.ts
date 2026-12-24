import { describe, expect, test } from 'bun:test';

import {
  AB_TESTING_DESCRIPTION_FIELDS,
  aggregateMailingCounts,
  computeAbTestingCompleted,
  computeAbTestingSampleCount,
  computeIsAbTestingSent,
  computeTotal,
  getAbTestingWinnerSelection,
  getDefaultAbTestingCampaignValues,
  selectAbTestingRecipients,
  selectAbTestingWinner,
} from '../index';

describe('A/B sample size (mailing.py:1029-1047)', () => {
  test('the share of contacts, at least one', () => {
    expect(computeAbTestingSampleCount(150, 10)).toBe(15);
    expect(computeAbTestingSampleCount(150, 20)).toBe(30);
    expect(computeAbTestingSampleCount(10, 2)).toBe(1);
    expect(computeAbTestingSampleCount(0, 10)).toBe(0);
  });

  test('_compute_total caps the total the same way (mailing.py:303-308)', () => {
    expect(computeTotal({ total: 150, abTestingEnabled: true, abTestingPc: 10 })).toBe(15);
    expect(computeTotal({ total: 5, abTestingEnabled: true, abTestingPc: 10 })).toBe(1);
    expect(computeTotal({ total: 100, abTestingEnabled: false, abTestingPc: 10 })).toBe(100);
    expect(computeTotal({ total: 100, abTestingEnabled: true, abTestingPc: 100 })).toBe(100);
  });
});

describe('_get_recipients A/B fragment (mailing.py:1029-1047)', () => {
  const sample = (items: readonly number[], count: number): number[] => items.slice(0, count);

  test('a non-winner version samples the remaining recipients', () => {
    expect(
      selectAbTestingRecipients({
        resIds: [5, 3, 4, 2, 1],
        alreadyMailed: new Set([1, 2]),
        abTestingEnabled: true,
        isWinnerMailing: false,
        abTestingPc: 100,
        sample,
      }),
    ).toEqual([3, 4, 5]);
  });

  test('the winner mailing takes every recipient', () => {
    expect(
      selectAbTestingRecipients({
        resIds: [1, 2],
        alreadyMailed: new Set([1]),
        abTestingEnabled: true,
        isWinnerMailing: true,
        abTestingPc: 10,
        sample,
      }),
    ).toEqual([1, 2]);
  });

  test('disabled A/B testing takes every recipient', () => {
    expect(
      selectAbTestingRecipients({
        resIds: [1, 2],
        alreadyMailed: new Set(),
        abTestingEnabled: false,
        isWinnerMailing: false,
        abTestingPc: 10,
        sample,
      }),
    ).toEqual([1, 2]);
  });

  test('the sample never exceeds the remaining recipients', () => {
    expect(
      selectAbTestingRecipients({
        resIds: [1, 2, 3],
        alreadyMailed: new Set([1, 2]),
        abTestingEnabled: true,
        isWinnerMailing: false,
        abTestingPc: 10,
        sample,
      }),
    ).toEqual([3]);
  });
});

describe('winner selection (mailing.py:942-949)', () => {
  test('the value and its label', () => {
    expect(getAbTestingWinnerSelection('opened_ratio')).toEqual({
      value: 'opened_ratio',
      description: 'Highest Open Rate',
    });
    expect(getAbTestingWinnerSelection('manual')).toEqual({
      value: 'manual',
      description: 'Manual',
    });
  });

  test('a campaign is completed once it has a winner (utm_campaign.py:47-50)', () => {
    expect(computeAbTestingCompleted(3)).toBe(true);
    expect(computeAbTestingCompleted(false)).toBe(false);
  });

  test('a test is sent when a sibling is done (mailing.py:536-540)', () => {
    expect(computeIsAbTestingSent(['draft', 'done'])).toBe(true);
    expect(computeIsAbTestingSent(['draft', 'in_queue'])).toBe(false);
  });
});

describe('_get_default_ab_testing_campaign_values (mailing.py:951-962)', () => {
  const mailing = {
    ids: [7],
    mailingType: 'mail',
    abTestingScheduleDatetime: '2026-01-01 10:00:00',
    abTestingWinnerSelection: 'opened_ratio',
    subject: 'Newsletter',
    userId: 4,
  };

  test('mailing values are the fallback', () => {
    expect(
      getDefaultAbTestingCampaignValues({
        mailing,
        currentUserId: 9,
        nowLabel: '2026-12-24 10:00:00',
      }),
    ).toEqual({
      ab_testing_schedule_datetime: '2026-01-01 10:00:00',
      ab_testing_winner_selection: 'opened_ratio',
      mailing_mail_ids: [7],
      name: 'A/B Test: Newsletter',
      user_id: 4,
    });
  });

  test('requested values win, then the current user', () => {
    const values = getDefaultAbTestingCampaignValues({
      values: { ab_testing_schedule_datetime: '2026-02-02 10:00:00', subject: 'Other', user_id: 5 },
      mailing: { ...mailing, userId: false, subject: false },
      currentUserId: 9,
      nowLabel: '2026-12-24 10:00:00',
    });
    expect(values.ab_testing_schedule_datetime).toBe('2026-02-02 10:00:00');
    expect(values.name).toBe('A/B Test: Other');
    expect(values.user_id).toBe(5);
  });

  test('no subject uses the datetime label and a non-mail type has no mailings', () => {
    const values = getDefaultAbTestingCampaignValues({
      mailing: { ...mailing, subject: false, mailingType: 'other' },
      currentUserId: 9,
      nowLabel: '2026-12-24 10:00:00',
    });
    expect(values.name).toBe('A/B Test: 2026-12-24 10:00:00');
    expect(values.mailing_mail_ids).toEqual([]);
  });
});

describe('utm.campaign._compute_mailing_mail_count (utm_campaign.py:52-66)', () => {
  test('counts all mailings and the A/B ones per campaign', () => {
    const result = aggregateMailingCounts([
      { campaignId: 1, abTestingEnabled: false, count: 3 },
      { campaignId: 1, abTestingEnabled: true, count: 2 },
      { campaignId: 2, abTestingEnabled: true, count: 4 },
    ]);
    expect(result.get(1)).toEqual({ mailingMailCount: 5, abTestingMailingsCount: 2 });
    expect(result.get(2)).toEqual({ mailingMailCount: 4, abTestingMailingsCount: 4 });
  });
});

describe('action_send_winner_mailing choice (mailing.py:888-913)', () => {
  const mailings = [
    { id: 1, state: 'done', openedRatio: 66.67, clicksRatio: 10, repliedRatio: 5 },
    { id: 2, state: 'done', openedRatio: 50, clicksRatio: 30, repliedRatio: 1 },
    { id: 3, state: 'draft', openedRatio: 100, clicksRatio: 100, repliedRatio: 100 },
  ];

  test('the highest opened ratio among sent mailings wins', () => {
    expect(
      selectAbTestingWinner({ mailings, sortedBy: 'opened_ratio', anyCompleted: false }),
    ).toEqual({
      kind: 'winner',
      id: 1,
    });
    expect(
      selectAbTestingWinner({ mailings, sortedBy: 'clicks_ratio', anyCompleted: false }),
    ).toEqual({
      kind: 'winner',
      id: 2,
    });
  });

  test('manual keeps the first mailing', () => {
    expect(selectAbTestingWinner({ mailings, sortedBy: 'manual', anyCompleted: false })).toEqual({
      kind: 'winner',
      id: 1,
    });
  });

  test('a completed campaign, no sent mailing or unknown key is an error', () => {
    expect(
      selectAbTestingWinner({ mailings, sortedBy: 'opened_ratio', anyCompleted: true }),
    ).toEqual({
      kind: 'error',
      error: 'completed',
    });
    expect(
      selectAbTestingWinner({
        mailings: [mailings[2]],
        sortedBy: 'opened_ratio',
        anyCompleted: false,
      }),
    ).toEqual({ kind: 'error', error: 'no-sent' });
    expect(selectAbTestingWinner({ mailings, sortedBy: 'unknown', anyCompleted: false })).toEqual({
      kind: 'error',
      error: 'unknown-sort',
    });
  });

  test('the description depends on five fields (mailing.py:542-544)', () => {
    expect(AB_TESTING_DESCRIPTION_FIELDS).toEqual([
      'ab_testing_enabled',
      'ab_testing_pc',
      'ab_testing_schedule_datetime',
      'ab_testing_winner_selection',
      'campaign_id',
    ]);
  });
});
