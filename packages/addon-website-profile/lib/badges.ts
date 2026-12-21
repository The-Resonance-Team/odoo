// Pure ports of the website_profile badge and rank page helpers.
// Source: odoo-old/addons/website_profile (pinned 67611077d3ee):
// - controllers/main.py _prepare_badges_domain      :156-163
// - controllers/main.py _prepare_ranks_badges_values :165-181
// - views/website_profile.xml badge displays         :168-170,265-306,381-389

import type { Domain, DomainLeaf } from './domain';

export interface BadgeCategoryInput {
  readonly badgeCategory?: string;
}

/**
 * _prepare_badges_domain (controllers/main.py:156-163): published badges,
 * and when the badge_category key is present (an empty string counts, Odoo
 * tests `in kwargs`), challenge category = value ANDed in front. The
 * normalized prefix domain is ['&', category, published].
 */
export function prepareBadgesDomain(input: BadgeCategoryInput = {}): Domain {
  const published: DomainLeaf = ['website_published', '=', true];
  if (input.badgeCategory === undefined) {
    return [published];
  }
  return ['&', ['challenge_ids.challenge_category', '=', input.badgeCategory], published];
}

/**
 * _prepare_ranks_badges_values (controllers/main.py:167-169): ranks are only
 * searched when badge_category is absent.
 */
export function shouldLoadRanks(input: BadgeCategoryInput = {}): boolean {
  return input.badgeCategory === undefined;
}

export interface GrantedUsersCount {
  readonly grantedUsersCount: number;
}

/**
 * badges.sorted("granted_users_count", reverse=True) (controllers/main.py:173):
 * descending by granted user count, stable for equal counts like Python's
 * sorted.
 */
export function sortBadgesByGrantedCount<T extends GrantedUsersCount>(badges: readonly T[]): T[] {
  return [...badges].sort((left, right) => right.grantedUsersCount - left.grantedUsersCount);
}

export interface KarmaRank {
  readonly karmaMin: number;
}

/**
 * The order='karma_min DESC' search of ranks (controllers/main.py:169):
 * descending karma minimum, stable for equal values.
 */
export function sortRanksByKarmaMinDesc<T extends KarmaRank>(ranks: readonly T[]): T[] {
  return [...ranks].sort((left, right) => right.karmaMin - left.karmaMin);
}

export interface BadgePublication {
  readonly badgeWebsitePublished: boolean;
}

/**
 * The sidebar badge count (views/website_profile.xml:170):
 * len(user.badge_ids.filtered(lambda b: b.badge_id.website_published)), unlike
 * the all-users badge_count which counts every badge.
 */
export function countPublishedBadges(badges: readonly BadgePublication[]): number {
  return badges.filter((badge) => badge.badgeWebsitePublished).length;
}

export type BadgeImageKind = 'image' | 'level-svg';

/**
 * The badge header (views/website_profile.xml:382-385): the level SVG is
 * shown only when there is no image AND a level; otherwise the image field is
 * used (even when both are empty).
 */
export function badgeImageKind(input: {
  readonly hasImage: boolean;
  readonly level?: string | null;
}): BadgeImageKind {
  return !input.hasImage && Boolean(input.level) ? 'level-svg' : 'image';
}

/** The level SVG path of views/website_profile.xml:382-383. */
export function badgeLevelImagePath(level: string): string {
  return `/website_profile/static/src/img/badge_${level}.svg`;
}

/**
 * The "Get Badges"/"All Badges" link (views/website_profile.xml:292-304):
 * the category query string appears only when the user has no badges and a
 * badge category is set; otherwise the plain page URL.
 */
export function ranksBadgesUrl(input: {
  readonly hasBadges: boolean;
  readonly badgeCategory?: string | null;
}): string {
  return !input.hasBadges && input.badgeCategory
    ? `/profile/ranks_badges?badge_category=${input.badgeCategory}`
    : '/profile/ranks_badges';
}
