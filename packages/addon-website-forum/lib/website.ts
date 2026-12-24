// Pure ports of the website, gamification and user integrations.
// Source: odoo-old/addons/website_forum/models/website.py (pinned
// 67611077d3ee):17-59, models/res_users.py:15-21,
// models/gamification_challenge.py:7-9 and
// models/gamification_karma_tracking.py:8-9.
// The website configurator's menu unlink is an ORM operation and stays out.

export interface LinkEntry {
  readonly text: string;
  readonly href: string;
}

/** `get_suggested_controllers` (website.py:17-20): the Forum controller entry. */
export function websiteSuggestedControllers(
  base: readonly (readonly [string, string, string])[],
  forumLabel: string,
  forumUrl: string,
): (readonly [string, string, string])[] {
  return [...base, [forumLabel, forumUrl, 'website_forum'] as const];
}

/** `configurator_get_footer_links` (website.py:22-25): the Forum footer link. */
export function websiteFooterLinks(base: readonly LinkEntry[], forumLabel: string): LinkEntry[] {
  return [...base, { text: forumLabel, href: '/forum' }];
}

/** `_get_search_scopes` (website.py:33-37): the forums search scope. */
export function websiteSearchScopes(
  base: Readonly<Record<string, { readonly label: string; readonly url: string }>>,
  forumsLabel: string,
): Record<string, { readonly label: string; readonly url: string }> {
  return { ...base, forums: { label: forumsLabel, url: '/website/search/forums' } };
}

/** `_search_get_details` (website.py:39-45): which detail builders run per search type. */
export function websiteSearchDetailBuilders(
  searchType: string,
): readonly ('forum.post' | 'forum.tag')[] {
  const builders: ('forum.post' | 'forum.tag')[] = [];
  if (searchType === 'forums' || searchType === 'forum_post' || searchType === 'all') {
    builders.push('forum.post');
  }
  if (searchType === 'forums' || searchType === 'forum_tag') {
    builders.push('forum.tag');
  }
  return builders;
}

/**
 * `_update_forum_count` (website.py:47-59): a forum without a website is
 * shared by every website, so `website_domain` matches `[False, id]`.
 */
export function forumCountForWebsite(
  forumWebsiteIds: readonly (number | false)[],
  websiteId: number,
): number {
  return forumWebsiteIds.filter((id) => id === false || id === websiteId).length;
}

export interface SelectionPair {
  readonly value: string;
  readonly label: string;
}

/** `challenge_category` selection_add (gamification_challenge.py:7-9). */
export function challengeCategorySelection(base: readonly SelectionPair[]): SelectionPair[] {
  return [...base, { value: 'forum', label: 'Website / Forum' }];
}

/** `_get_origin_selection_values` (gamification_karma_tracking.py:8-9). */
export function karmaTrackingOriginSelection(
  base: readonly SelectionPair[],
  forumPostDisplayName: string,
): SelectionPair[] {
  return [...base, { value: 'forum.post', label: forumPostDisplayName }];
}

/** `get_gamification_redirection_data` (res_users.py:15-21). */
export function gamificationRedirectionData(
  base: readonly LinkEntry[],
  forumLabel: string,
): LinkEntry[] {
  return [...base, { text: forumLabel, href: '/forum' }];
}
