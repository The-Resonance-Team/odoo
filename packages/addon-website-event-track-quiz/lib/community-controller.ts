// Pure ports of the website_event_track_quiz community leaderboard.
// Source: odoo-old/addons/website_event_track_quiz/controllers/community.py
// (pinned 67611077d3ee):
//   class page sizes                :13-14
//   _get_community_leaderboard_render_values :34-54
//   _get_leaderboard                :56-88
// The routes, the rendering, the read_group search, the pager call and the
// visitor browse stay with the caller.

/** `_visitors_per_page` (:13). */
export const LEADERBOARD_VISITORS_PER_PAGE = 30;

/** `_pager_max_pages` (:14). */
export const LEADERBOARD_PAGER_MAX_PAGES = 5;

/** One `event.track.visitor` read_group row, already ordered by the caller. */
export interface TrackVisitorPoints {
  readonly visitorId: bigint;
  readonly points: number;
}

/** The `website.visitor` records Odoo browses for the ranked ids. */
export interface LeaderboardVisitor {
  readonly id: bigint;
  readonly displayName: string;
}

export interface LeaderboardEntry {
  readonly visitorId: bigint;
  readonly points: number;
  readonly position: number;
}

export interface LeaderboardValues {
  readonly top3Visitors: readonly LeaderboardEntry[];
  readonly visitors: readonly LeaderboardEntry[];
  readonly currentVisitorPosition: number | null;
  readonly currentVisitorId: bigint | null;
  readonly searchedName: string | null;
}

/**
 * `_get_leaderboard` (:56-88): rank the points rows, skipping visitors that no
 * longer exist. A position is consumed by every existing visitor, even one
 * filtered out by the searched name; the current visitor's position is set
 * only when it is listed. `rows` must keep Odoo's order (points desc, visitor
 * id asc).
 */
export function computeLeaderboard(values: {
  readonly rows: readonly TrackVisitorPoints[];
  readonly visitorsById: ReadonlyMap<bigint, LeaderboardVisitor>;
  readonly currentVisitorId: bigint | null;
  readonly searchedName?: string | null;
}): LeaderboardValues {
  const searchedName = values.searchedName ?? null;
  const visitors: LeaderboardEntry[] = [];
  let position = 1;
  let currentVisitorPosition: number | null = null;
  for (const row of values.rows) {
    const visitor = values.visitorsById.get(row.visitorId);
    if (!visitor) {
      continue;
    }
    const matches =
      !searchedName || visitor.displayName.toLowerCase().includes(searchedName.toLowerCase());
    if (matches) {
      visitors.push({ visitorId: row.visitorId, points: row.points, position });
      if (values.currentVisitorId != null && values.currentVisitorId === visitor.id) {
        currentVisitorPosition = position;
      }
    }
    position += 1;
  }
  return {
    top3Visitors: visitors.slice(0, 3),
    visitors,
    currentVisitorPosition,
    currentVisitorId: values.currentVisitorId,
    searchedName,
  };
}

export interface LeaderboardRenderValues {
  readonly visitors: readonly LeaderboardEntry[];
  readonly page: number | null;
  readonly pageCount: number;
  readonly scope: number;
  readonly scrollToPosition: boolean;
}

/**
 * `_get_community_leaderboard_render_values` page decision (:38-53): no
 * visitors means page_count 0; otherwise the page count is ceil(count/30),
 * a known current visitor position with no page jumps to their page and
 * asks the template to scroll, no page means page 1, the pager scope is
 * capped at 5 pages and the visitors are sliced to the page. Building the
 * pager dict and the url is the caller's.
 */
export function computeLeaderboardRenderValues(values: {
  readonly visitors: readonly LeaderboardEntry[];
  readonly currentVisitorPosition: number | null;
  readonly page: number | null;
  readonly visitorsPerPage?: number;
  readonly pagerMaxPages?: number;
}): LeaderboardRenderValues {
  const visitorsPerPage = values.visitorsPerPage ?? LEADERBOARD_VISITORS_PER_PAGE;
  const pagerMaxPages = values.pagerMaxPages ?? LEADERBOARD_PAGER_MAX_PAGES;
  const userCount = values.visitors.length;
  if (userCount === 0) {
    return { visitors: [], page: null, pageCount: 0, scope: 0, scrollToPosition: false };
  }
  const pageCount = Math.ceil(userCount / visitorsPerPage);
  let page = values.page;
  let scrollToPosition = false;
  if (values.currentVisitorPosition && !page) {
    scrollToPosition = true;
    page = Math.ceil(values.currentVisitorPosition / visitorsPerPage);
  } else if (!page) {
    page = 1;
  }
  const scope = pageCount < pagerMaxPages ? pageCount : pagerMaxPages;
  return {
    visitors: values.visitors.slice((page - 1) * visitorsPerPage, page * visitorsPerPage),
    page,
    pageCount,
    scope,
    scrollToPosition,
  };
}
