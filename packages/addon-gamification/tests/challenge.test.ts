import { describe, expect, test } from 'bun:test';

import {
  acceptChallengeCommands,
  challengeEnded,
  challengeStateWriteEffect,
  challengeUserDomainCommands,
  challengeUsersChanged,
  defaultChallengeUserDomain,
  discardChallengeCommands,
  goalInitialCurrent,
  nextReportDate,
  planChallengeCron,
  planChallengeUserRecompute,
  startEndDateForPeriod,
} from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/gamification_challenge.py.

const TODAY = '2021-06-15';

describe('startEndDateForPeriod (gamification_challenge.py:20-53)', () => {
  test('daily is today twice, as datetime strings', () => {
    expect(startEndDateForPeriod('daily', TODAY)).toEqual({
      start: '2021-06-15 00:00:00',
      end: '2021-06-15 00:00:00',
    });
  });

  test('weekly runs from Monday to the next Monday', () => {
    expect(startEndDateForPeriod('weekly', TODAY)).toEqual({
      start: '2021-06-14 00:00:00',
      end: '2021-06-21 00:00:00',
    });
    expect(startEndDateForPeriod('weekly', '2021-06-14')).toEqual({
      start: '2021-06-14 00:00:00',
      end: '2021-06-21 00:00:00',
    });
  });

  test('monthly and yearly cover the calendar period', () => {
    expect(startEndDateForPeriod('monthly', TODAY)).toEqual({
      start: '2021-06-01 00:00:00',
      end: '2021-06-30 00:00:00',
    });
    expect(startEndDateForPeriod('yearly', TODAY)).toEqual({
      start: '2021-01-01 00:00:00',
      end: '2021-12-31 00:00:00',
    });
  });

  test('once returns the challenge dates untouched', () => {
    expect(startEndDateForPeriod('once', TODAY, '2021-05-01', '2021-05-31')).toEqual({
      start: '2021-05-01',
      end: '2021-05-31',
    });
    expect(startEndDateForPeriod('once', TODAY)).toEqual({ start: false, end: false });
  });
});

describe('nextReportDate (gamification_challenge.py:167-185)', () => {
  test('adds the frequency offset', () => {
    expect(nextReportDate('2021-06-15', 'daily')).toBe('2021-06-16');
    expect(nextReportDate('2021-06-15', 'weekly')).toBe('2021-06-22');
    expect(nextReportDate('2021-06-15', 'monthly')).toBe('2021-07-15');
    expect(nextReportDate('2021-06-15', 'yearly')).toBe('2022-06-15');
  });

  test('relativedelta clamps at month end', () => {
    expect(nextReportDate('2021-01-31', 'monthly')).toBe('2021-02-28');
    expect(nextReportDate('2024-02-29', 'yearly')).toBe('2025-02-28');
  });

  test('never and onchange have no next date', () => {
    expect(nextReportDate('2021-06-15', 'never')).toBe(false);
    expect(nextReportDate('2021-06-15', 'onchange')).toBe(false);
  });
});

describe('challengeEnded (gamification_challenge.py:654-663)', () => {
  test('a once challenge ends the day after its end date', () => {
    expect(challengeEnded('once', false, '2021-06-14', TODAY)).toBe(true);
    expect(challengeEnded('once', false, '2021-06-15', TODAY)).toBe(false);
    expect(challengeEnded('once', false, false, TODAY)).toBe(false);
  });

  test('a periodic end is a datetime string and never equals yesterday', () => {
    expect(challengeEnded('monthly', false, false, '2021-07-01')).toBe(false);
    expect(challengeEnded('daily', false, false, TODAY)).toBe(false);
  });

  test('force ends any challenge', () => {
    expect(challengeEnded('monthly', false, false, TODAY, true)).toBe(true);
  });
});

describe('goalInitialCurrent (gamification_challenge.py:409-412)', () => {
  test('starts just below a higher target and just above a lower one', () => {
    expect(goalInitialCurrent('higher', 5)).toBe(0);
    expect(goalInitialCurrent('higher', -3)).toBe(-4);
    expect(goalInitialCurrent('higher', 1)).toBe(0);
    expect(goalInitialCurrent('lower', 5)).toBe(6);
    expect(goalInitialCurrent('lower', -3)).toBe(0);
  });
});

describe('defaultChallengeUserDomain (gamification_challenge.py:69-75)', () => {
  test('is the Python repr of the internal user domain', () => {
    expect(defaultChallengeUserDomain(3)).toBe(
      '["&", ("all_group_ids", "in", [3]), ("active", "=", True)]',
    );
  });
});

describe('challengeStateWriteEffect (gamification_challenge.py:205-231)', () => {
  test('maps the state transitions', () => {
    expect(challengeStateWriteEffect('inprogress', false)).toEqual({ kind: 'start' });
    expect(challengeStateWriteEffect('done', false)).toEqual({ kind: 'done' });
    expect(challengeStateWriteEffect('draft', true)).toEqual({ kind: 'reset_blocked' });
    expect(challengeStateWriteEffect('draft', false)).toEqual({ kind: 'reset' });
    expect(challengeStateWriteEffect(false, false)).toEqual({ kind: 'none' });
  });
});

describe('planChallengeCron (gamification_challenge.py:233-260)', () => {
  test('starts due drafts and closes overdue in-progress challenges', () => {
    const plan = planChallengeCron(
      [
        { id: 1, state: 'draft', startDate: '2021-06-10', endDate: false },
        { id: 2, state: 'draft', startDate: TODAY, endDate: false },
        { id: 3, state: 'draft', startDate: '2021-06-16', endDate: false },
        { id: 4, state: 'inprogress', startDate: false, endDate: '2021-06-14' },
        { id: 5, state: 'inprogress', startDate: false, endDate: TODAY },
        { id: 6, state: 'inprogress', startDate: false, endDate: false },
        { id: 7, state: 'done', startDate: false, endDate: '2021-06-01' },
      ],
      TODAY,
    );
    expect(plan).toEqual({ startIds: [1, 2], closeIds: [4] });
  });
});

describe('challengeUsersChanged and planChallengeUserRecompute (gamification_challenge.py:320-329)', () => {
  test('compares the id sets, not their order', () => {
    expect(challengeUsersChanged([1, 2], [2, 1])).toBe(false);
    expect(challengeUsersChanged([1, 2], [1, 2, 3])).toBe(true);
    expect(challengeUsersChanged([], [1])).toBe(true);
  });

  test('plans a write only for a domain challenge whose users changed', () => {
    expect(
      planChallengeUserRecompute([
        { id: 1, userDomain: '[("active","=",True)]', userIds: [1, 2], domainUserIds: [2, 1] },
        { id: 2, userDomain: '[("active","=",True)]', userIds: [1], domainUserIds: [1, 2] },
        { id: 3, userDomain: false, userIds: [1], domainUserIds: [1, 2] },
      ]),
    ).toEqual([{ challengeId: 2, userIds: [1, 2] }]);
  });
});

describe('challenge user commands (gamification_challenge.py:193-211, 640-652)', () => {
  test('extends the user domain commands', () => {
    expect(challengeUserDomainCommands(false, [1, 2])).toEqual([
      [4, 1],
      [4, 2],
    ]);
    expect(challengeUserDomainCommands([[4, 9]], [1])).toEqual([
      [4, 9],
      [4, 1],
    ]);
  });

  test('accept links the user and clears the invitation; discard only clears it', () => {
    expect(acceptChallengeCommands(7)).toEqual({ invitedUserIds: [[3, 7]], userIds: [[4, 7]] });
    expect(discardChallengeCommands(7)).toEqual({ invitedUserIds: [[3, 7]] });
  });
});
