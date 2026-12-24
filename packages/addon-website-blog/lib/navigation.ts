// Archive navigation, tag toggling and sitemap entries.
// Source: odoo-old/addons/website_blog/controllers/main.py :26-54, :178-199,
// :243-256, :262-280 (pinned 20.0 checkout, commit 67611077d3ee).

import { addMonthsClamped, formatServerDatetime } from './dates';

/** Comments per page on the post page (main.py:24); the pager is the caller's. */
export const POST_COMMENT_PER_PAGE = 10;

export interface NavMonth {
  /** DEFAULT_SERVER_DATETIME_FORMAT of the month start. */
  readonly dateBegin: string;
  /** Start plus one month (day clamped). */
  readonly dateEnd: string;
  readonly month: number;
  readonly year: number;
}

/**
 * `nav_list` (:35-54): the published_date:month groups. Month names and
 * locale formatting (babel) stay with the caller; the year key is the UTC
 * year of the group start and the entries keep the input order.
 */
export function groupPublishedDatesByMonth(dates: readonly Date[]): Map<number, NavMonth[]> {
  const result = new Map<number, NavMonth[]>();
  for (const start of dates) {
    const year = start.getUTCFullYear();
    const entries = result.get(year) ?? [];
    entries.push({
      dateBegin: formatServerDatetime(start),
      dateEnd: formatServerDatetime(addMonthsClamped(start, 1)),
      month: start.getUTCMonth() + 1,
      year,
    });
    result.set(year, entries);
  }
  return result;
}

/**
 * `tags_list` (:26-33): toggle the current tag in the list, keeping order.
 * The list is copied, like Odoo's `list(tag_ids)`.
 */
export function toggleTagId(tagIds: readonly number[], currentTag: number): number[] {
  const result = [...tagIds];
  const index = result.indexOf(currentTag);
  if (index === -1) {
    result.push(currentTag);
  } else {
    result.splice(index, 1);
  }
  return result;
}

/** `tags_list` (:33): the slugs of the browsed tags joined with commas. */
export function joinSlugs(slugs: readonly string[]): string {
  return slugs.join(',');
}

export interface SitemapEntry {
  readonly loc: string;
  readonly lastmod?: string;
}

/** `match(loc)` of sitemap_blog (:184-185). */
export function matchSitemapQuery(loc: string, qs: string | null | undefined): boolean {
  return !qs || loc.toLowerCase().includes(qs.toLowerCase());
}

/**
 * `sitemap_blog` (:178-190): the /blog index only when several blogs exist,
 * then one entry per blog, each filtered by the query string.
 */
export function sitemapBlogEntries(
  blogSlugs: readonly string[],
  qs?: string | null,
): SitemapEntry[] {
  const entries: SitemapEntry[] = [];
  if (blogSlugs.length > 1 && matchSitemapQuery('/blog', qs)) {
    entries.push({ loc: '/blog' });
  }
  for (const slug of blogSlugs) {
    const loc = `/blog/${slug}`;
    if (matchSitemapQuery(loc, qs)) {
      entries.push({ loc });
    }
  }
  return entries;
}

export interface BlogPostSitemapSource {
  readonly blogSlug: string;
  readonly postSlug: string;
  readonly writeDate: Date | null;
  readonly createDate: Date;
}

/**
 * `sitemap_blog_post` (:262-280): the canonical /blog/<blog>/<post> URL with
 * the last modification day (write date, else creation date).
 */
export function sitemapBlogPostEntries(
  posts: readonly BlogPostSitemapSource[],
  qs?: string | null,
): SitemapEntry[] {
  const entries: SitemapEntry[] = [];
  for (const post of posts) {
    const loc = `/blog/${post.blogSlug}/${post.postSlug}`;
    if (matchSitemapQuery(loc, qs)) {
      const lastmod = (post.writeDate ?? post.createDate).toISOString().slice(0, 10);
      entries.push({ loc, lastmod });
    }
  }
  return entries;
}

/**
 * `blog_feed` (:243-256): the feed length, `min(int(limit), 50)`. A limit
 * that is not an integer raises in Odoo; here it throws a RangeError with the
 * same cause.
 */
export function clampFeedLimit(limit: string | number, max = 50): number {
  const parsed = typeof limit === 'number' ? Math.trunc(limit) : Number.parseInt(limit, 10);
  if (Number.isNaN(parsed)) {
    throw new RangeError(`invalid literal for int(): '${String(limit)}'`);
  }
  return Math.min(parsed, max);
}

/** `old_blog_post` (:258-260): the pre-v14 URL redirects permanently. */
export function oldBlogPostUrl(blogSlug: string, postSlug: string): string {
  return `/blog/${blogSlug}/${postSlug}`;
}
