// Pure ports of the website_profile leaderboard helpers.
// Source: odoo-old/addons/website_profile/controllers/main.py (pinned
// 67611077d3ee):
// - class constants                        :23-24
// - view_all_users_page                    :207-289
// - _get_position_map                      :291-297
// - _get_user_tracking_karma_gain_position :299-310
// _prepare_all_users_values (:193-205) lives in user-values.ts.

export const USERS_PER_PAGE = 30;
export const PAGER_MAX_PAGES = 5;
export const ALL_USERS_ORDER = 'karma DESC, id DESC';

import type { Domain } from './domain';

/** dom of view_all_users_page (main.py:211) and position_domain (:233). */
export const ALL_USERS_BASE_DOMAIN: Domain = [
  ['karma', '>', 1],
  ['website_published', '=', true],
];

/**
 * The dom of view_all_users_page (main.py:211-221): karma > 1 and published,
 * plus, with a search term, (name ilike term OR commercial company name ilike
 * term) ANDed in front. Odoo's Domain.AND prefix is normalized here to
 * ['&','&','|', ...], which evaluates to ((name OR company) AND karma AND published).
 */
export function allUsersDomain(searchTerm?: string | null): Domain {
  if (!searchTerm) {
    return ALL_USERS_BASE_DOMAIN;
  }
  return [
    '&',
    '&',
    '|',
    ['name', 'ilike', searchTerm],
    ['partner_id.commercial_company_name', 'ilike', searchTerm],
    ['karma', '>', 1],
    ['website_published', '=', true],
  ];
}

/** math.ceil(user_count / _users_per_page) (main.py:227). */
export function computePageCount(userCount: number, usersPerPage: number = USERS_PER_PAGE): number {
  return Math.ceil(userCount / usersPerPage);
}

/** The pager scope (main.py:228-230): page_count if strictly below the max, else the max. */
export function computePagerScope(pageCount: number, maxPages: number = PAGER_MAX_PAGES): number {
  return pageCount < maxPages ? pageCount : maxPages;
}

/** render_values['group_by'] = group_by or 'all' (main.py:216-219). */
export function groupByOrAll(groupBy?: string | null): string {
  return groupBy || 'all';
}

export interface RenderValuesInput {
  readonly searchTerm?: string | null;
  readonly groupBy?: string | null;
}

/**
 * The search/group_by part of render_values (main.py:214-219): an absent
 * search is null and an absent group_by becomes 'all'.
 */
export function prepareRenderValues(input: RenderValuesInput = {}): {
  readonly search: string | null;
  readonly groupBy: string;
} {
  return { search: input.searchTerm ?? null, groupBy: groupByOrAll(input.groupBy) };
}

function dateOnly(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  const result = dateOnly(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * dateutil.relativedelta(months=-months) semantics: subtract whole months and
 * clamp the day to the last day of the target month (March 31 -> February 28).
 */
function subtractMonths(date: Date, months: number): Date {
  const source = dateOnly(date);
  const day = source.getDate();
  const target = new Date(source.getFullYear(), source.getMonth() - months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return target;
}

export interface KarmaGainRange {
  readonly fromDate: Date | null;
  readonly toDate: Date;
}

/**
 * The boundaries of _get_user_tracking_karma_gain_position (main.py:299-310),
 * also computed at :235-242: week is today minus 7 days, month is today minus
 * one relativedelta month (day clamped), anything else has no from_date.
 * to_date is fields.Date.today(); only the Y/M/D of `today` is used.
 */
export function karmaGainRange(groupBy: string | null | undefined, today: Date): KarmaGainRange {
  const toDate = dateOnly(today);
  if (groupBy === 'week') {
    return { fromDate: addDays(toDate, -7), toDate };
  }
  if (groupBy === 'month') {
    return { fromDate: subtractMonths(toDate, 1), toDate };
  }
  return { fromDate: null, toDate };
}

export interface KarmaPositionData {
  readonly karmaPosition?: number | null;
  readonly karmaGainTotal?: number | null;
}

export interface KarmaPositionResult extends KarmaPositionData {
  readonly userId: number;
}

/**
 * The dict comprehension of _get_position_map (main.py:291-297) and
 * _get_user_tracking_karma_gain_position (:310): the result rows keyed by
 * user_id.
 */
export function positionMapFromResults(
  results: readonly KarmaPositionResult[],
): Map<number, KarmaPositionData> {
  const map = new Map<number, KarmaPositionData>();
  for (const { userId, karmaPosition, karmaGainTotal } of results) {
    map.set(userId, { karmaPosition, karmaGainTotal });
  }
  return map;
}

export interface PositionedUser {
  readonly position: number;
  readonly karmaGain: number;
}

/**
 * main.py:262-267: max_position defaults to 1 when there is no position data,
 * each user without data gets max_position + 1, a missing gain is 0, and the
 * list is stably sorted by position.
 */
export function applyKarmaPositions<T extends { readonly id: number }>(
  users: readonly T[],
  positionMap: ReadonlyMap<number, KarmaPositionData>,
): (T & PositionedUser)[] {
  const positions = [...positionMap.values()]
    .map((data) => data.karmaPosition)
    .filter((position): position is number => position !== null && position !== undefined);
  const maxPosition = positions.length > 0 ? Math.max(...positions) : 1;
  return users
    .map((user) => {
      const data = positionMap.get(user.id);
      return {
        ...user,
        position: data?.karmaPosition ?? maxPosition + 1,
        karmaGain: data?.karmaGainTotal ?? 0,
      };
    })
    .sort((left, right) => left.position - right.position);
}

/**
 * main.py:275-277: the current user's row uses position 0 (not max + 1) and
 * gain 0 when the position map has no entry.
 */
export function applyCurrentUserPosition<T>(
  values: T,
  data?: KarmaPositionData | null,
): T & PositionedUser {
  return { ...values, position: data?.karmaPosition ?? 0, karmaGain: data?.karmaGainTotal ?? 0 };
}

export interface CurrentUserInclusionInput {
  readonly websitePublished: boolean;
  readonly karma: number;
  readonly userId: number;
  readonly listedUserIds: readonly number[];
}

/**
 * main.py:269: the current user is added when published, with truthy karma
 * (0 is false; negative karma is truthy in Python) and not already listed.
 */
export function shouldIncludeCurrentUser(input: CurrentUserInclusionInput): boolean {
  return (
    input.websitePublished && Boolean(input.karma) && !input.listedUserIds.includes(input.userId)
  );
}

/**
 * render_values['top3_users'] (main.py:283): the first three rows only on
 * page 1 with no search term.
 */
export function top3Users<T>(
  users: readonly T[],
  input: { readonly searchTerm?: string | null; readonly page?: number } = {},
): T[] {
  const page = input.page ?? 1;
  return !input.searchTerm && page === 1 ? users.slice(0, 3) : [];
}
