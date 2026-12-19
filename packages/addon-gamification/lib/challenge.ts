// Pure ports of the challenge period, reporting, state and scheduling
// computes of Odoo 20 gamification.
// Source: odoo-old/addons/gamification/models/gamification_challenge.py
//   start_end_date_for_period   :20-53
//   default_get user domain     :69-75
//   REPORT_OFFSETS              :167-172
//   _get_next_report_date       :174-185
//   create/write user domain    :193-231
//   _cron_update                :233-260
//   _recompute_challenge_users  :320-329
//   accept_challenge            :640-645
//   discard_challenge           :647-652
//
// The ORM writes, the crons and the mail wiring are out of scope.

import {
  addDays,
  addMonths,
  addYears,
  firstDayOfMonth,
  lastDayOfMonth,
  mondayOfWeek,
  toDatetimeString,
  yesterday,
  type DateString,
} from './dates';

export type ChallengePeriod = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface PeriodDates {
  readonly start: string | false;
  readonly end: string | false;
}

/**
 * start_end_date_for_period (gamification_challenge.py:20-53): the goal
 * period around today. Odoo converts the periodic dates with
 * `fields.Datetime.to_string`, so they are datetime strings at midnight
 * ('YYYY-MM-DD 00:00:00'), while the 'once' period returns the challenge's
 * own date strings untouched (or false).
 */
export function startEndDateForPeriod(
  period: ChallengePeriod,
  today: DateString,
  defaultStartDate: string | false = false,
  defaultEndDate: string | false = false,
): PeriodDates {
  switch (period) {
    case 'daily':
      return { start: toDatetimeString(today), end: toDatetimeString(today) };
    case 'weekly': {
      const start = mondayOfWeek(today);
      return { start: toDatetimeString(start), end: toDatetimeString(addDays(start, 7)) };
    }
    case 'monthly':
      return {
        start: toDatetimeString(firstDayOfMonth(today)),
        end: toDatetimeString(lastDayOfMonth(today)),
      };
    case 'yearly':
      return {
        start: toDatetimeString(`${today.slice(0, 4)}-01-01`),
        end: toDatetimeString(`${today.slice(0, 4)}-12-31`),
      };
    default:
      return { start: defaultStartDate, end: defaultEndDate };
  }
}

export type ReportFrequency = 'never' | 'onchange' | 'daily' | 'weekly' | 'monthly' | 'yearly';

/**
 * _get_next_report_date (gamification_challenge.py:167-185): the last report
 * date plus the frequency offset (a month or year step clamps like
 * relativedelta), or false for 'never'/'onchange'.
 */
export function nextReportDate(
  lastReportDate: DateString,
  frequency: ReportFrequency,
): DateString | false {
  switch (frequency) {
    case 'daily':
      return addDays(lastReportDate, 1);
    case 'weekly':
      return addDays(lastReportDate, 7);
    case 'monthly':
      return addMonths(lastReportDate, 1);
    case 'yearly':
      return addYears(lastReportDate, 1);
    default:
      return false;
  }
}

/**
 * The `challenge_ended` test of _check_challenge_reward
 * (gamification_challenge.py:654-663): forced, or the period end equals
 * yesterday's date string. Because periodic ends are datetime strings and
 * yesterday is a date string, a periodic challenge never compares equal; only
 * a 'once' challenge whose end date is yesterday ends. This quirk is Odoo's.
 */
export function challengeEnded(
  period: ChallengePeriod,
  startDate: string | false,
  endDate: string | false,
  today: DateString,
  force = false,
): boolean {
  if (force) {
    return true;
  }
  const periodDates = startEndDateForPeriod(period, today, startDate, endDate);
  return periodDates.end === yesterday(today);
}

/**
 * The initial `current` of a generated goal
 * (gamification_challenge.py:409-412): just below the target for a 'higher'
 * goal and just above it for a 'lower' one, so the first update always
 * computes it.
 */
export function goalInitialCurrent(condition: 'higher' | 'lower', targetGoal: number): number {
  return condition === 'higher' ? Math.min(targetGoal - 1, 0) : Math.max(targetGoal + 1, 0);
}

/**
 * default_get user_domain (gamification_challenge.py:69-75), the exact
 * Python-repr string Odoo builds for the internal user group.
 */
export function defaultChallengeUserDomain(groupId: number): string {
  return `["&", ("all_group_ids", "in", [${groupId}]), ("active", "=", True)]`;
}

export type ChallengeState = 'draft' | 'inprogress' | 'done';

export type ChallengeWriteEffect =
  | { readonly kind: 'none' }
  | { readonly kind: 'start' }
  | { readonly kind: 'done' }
  | { readonly kind: 'reset' }
  | { readonly kind: 'reset_blocked' };

/**
 * The state branch of `write` (gamification_challenge.py:205-231): starting
 * recomputes the users and generates goals, closing checks the rewards, and
 * resetting to draft is refused while an in-progress goal exists.
 */
export function challengeStateWriteEffect(
  state: ChallengeState | false | undefined,
  hasUnfinishedGoals: boolean,
): ChallengeWriteEffect {
  if (state === 'inprogress') {
    return { kind: 'start' };
  }
  if (state === 'done') {
    return { kind: 'done' };
  }
  if (state === 'draft') {
    return hasUnfinishedGoals ? { kind: 'reset_blocked' } : { kind: 'reset' };
  }
  return { kind: 'none' };
}

export interface ChallengeCronRecord {
  readonly id: number;
  readonly state: ChallengeState;
  readonly startDate: string | false;
  readonly endDate: string | false;
}

export interface ChallengeCronPlan {
  readonly startIds: readonly number[];
  readonly closeIds: readonly number[];
}

/**
 * The searches of _cron_update (gamification_challenge.py:233-260): draft
 * challenges whose start date is today or past are started, and in-progress
 * challenges whose end date is strictly before today are closed.
 */
export function planChallengeCron(
  challenges: readonly ChallengeCronRecord[],
  today: DateString,
): ChallengeCronPlan {
  return {
    startIds: challenges
      .filter(
        (challenge) =>
          challenge.state === 'draft' &&
          challenge.startDate !== false &&
          challenge.startDate <= today,
      )
      .map((challenge) => challenge.id),
    closeIds: challenges
      .filter(
        (challenge) =>
          challenge.state === 'inprogress' &&
          challenge.endDate !== false &&
          challenge.endDate < today,
      )
      .map((challenge) => challenge.id),
  };
}

/**
 * _recompute_challenge_users (gamification_challenge.py:320-329): Odoo
 * compares two recordsets with set equality ("up to reordering"), so only a
 * different id set counts as a change.
 */
export function challengeUsersChanged(
  currentUserIds: readonly number[],
  newUserIds: readonly number[],
): boolean {
  const current = new Set(currentUserIds);
  const next = new Set(newUserIds);
  if (current.size !== next.size) {
    return true;
  }
  return [...next].some((id) => !current.has(id));
}

export interface ChallengeUserDomainState {
  readonly id: number;
  readonly userDomain: string | false;
  readonly userIds: readonly number[];
  /** `self.env['res.users'].search(ast.literal_eval(user_domain)).ids`; the parse is out of scope. */
  readonly domainUserIds: readonly number[];
}

/** The writes of _recompute_challenge_users: one per challenge whose set changed. */
export function planChallengeUserRecompute(
  challenges: readonly ChallengeUserDomainState[],
): { readonly challengeId: number; readonly userIds: readonly number[] }[] {
  return challenges
    .filter(
      (challenge) =>
        challenge.userDomain && challengeUsersChanged(challenge.userIds, challenge.domainUserIds),
    )
    .map((challenge) => ({ challengeId: challenge.id, userIds: challenge.domainUserIds }));
}

/** A many2many command, e.g. `[4, userId]` (link) or `[3, userId]` (unlink). */
export type X2mCommand = readonly [4 | 3, number];

/**
 * The user domain extension of `create`/`write`
 * (gamification_challenge.py:193-203, 205-211): the searched users are
 * linked, after clearing an empty command list.
 */
export function challengeUserDomainCommands(
  existingCommands: readonly X2mCommand[] | false | undefined,
  userIds: readonly number[],
): X2mCommand[] {
  const commands = [...(existingCommands || [])];
  for (const userId of userIds) {
    commands.push([4, userId]);
  }
  return commands;
}

export interface AcceptChallengeCommands {
  readonly invitedUserIds: readonly X2mCommand[];
  readonly userIds: readonly X2mCommand[];
}

/** accept_challenge (gamification_challenge.py:640-645) x2m commands. */
export function acceptChallengeCommands(userId: number): AcceptChallengeCommands {
  return { invitedUserIds: [[3, userId]], userIds: [[4, userId]] };
}

/** discard_challenge (gamification_challenge.py:647-652) x2m commands. */
export function discardChallengeCommands(userId: number): {
  readonly invitedUserIds: readonly X2mCommand[];
} {
  return { invitedUserIds: [[3, userId]] };
}
