// Blog listing paging, counts, options and redirects.
// Source: odoo-old/addons/website_blog/controllers/main.py :56-241 and
// models/website.py :42-46 (pinned 20.0 checkout, commit 67611077d3ee).
// The domain and tag-grouping helpers live in ./blog-search.

export interface BlogStateInfo {
  readonly state: 'published' | 'unpublished' | 'scheduled';
  readonly published: number;
  readonly unpublished: number;
  readonly scheduled: number;
}

/**
 * `_prepare_blog_values` counts (main.py:92-106): published and scheduled are
 * searched, unpublished is the remainder of the whole domain.
 */
export function computeBlogStateCounts(input: {
  readonly total: number;
  readonly published: number;
  readonly scheduled: number;
}): { readonly published: number; readonly scheduled: number; readonly unpublished: number } {
  return {
    published: input.published,
    scheduled: input.scheduled,
    unpublished: input.total - input.published - input.scheduled,
  };
}

/** `_prepare_blog_values` paging (main.py:110,121-123): 12 posts per page. */
export const BLOG_POST_PER_PAGE = 12;

export function computeBlogPagerOffset(page: number, perPage = BLOG_POST_PER_PAGE): number {
  return (page - 1) * perPage;
}

export function computeBlogSearchLimit(page: number, perPage = BLOG_POST_PER_PAGE): number {
  return page * perPage;
}

/** `_prepare_blog_values` pager url_args (main.py:125-132). */
export function buildBlogIndexPagerArgs(input: {
  readonly search?: string | null;
  readonly dateBegin?: string | null;
  readonly dateEnd?: string | null;
}): Record<string, string> {
  const args: Record<string, string> = {};
  if (input.search) {
    args.search = input.search;
  }
  if (input.dateBegin && input.dateEnd) {
    args.date_begin = input.dateBegin;
    args.date_end = input.dateEnd;
  }
  return args;
}

/** `_get_blog_post_search_options` (main.py:56-64). */
export function getBlogPostSearchOptions(input: {
  readonly blogId?: number | null;
  readonly activeTagIds?: readonly number[];
  readonly dateBegin?: string | null;
  readonly dateEnd?: string | null;
  readonly state?: string | null;
  readonly noFuzzy?: boolean;
}): {
  allowFuzzy: boolean;
  blog: string | null;
  tag: string;
  date_begin: string | null;
  date_end: string | null;
  state: string | null;
} {
  return {
    allowFuzzy: !input.noFuzzy,
    blog: input.blogId ? String(input.blogId) : null,
    tag: (input.activeTagIds ?? []).map(String).join(','),
    date_begin: input.dateBegin ?? null,
    date_end: input.dateEnd ?? null,
    state: input.state ?? null,
  };
}

/** Slug ids are filtered for falsiness before being browsed (main.py:88). */
export function filterTruthyIds(ids: readonly (number | null | undefined | false)[]): number[] {
  return ids.filter((id): id is number => !!id);
}

/**
 * The self-healing tag slug redirect (main.py:89-96): when the requested tag
 * slug list differs from the existing tags' canonical slugs, redirect once
 * to the fixed path. An empty fixed slug removes the /tag segment. Returns
 * null when there is nothing to redirect.
 */
export function planTagSlugRedirect(input: {
  readonly requestedTags: string;
  readonly activeTagSlugs: readonly string[];
  readonly fullPath: string;
}): string | null {
  const fixedTagSlug = input.activeTagSlugs.join(',');
  if (fixedTagSlug === input.requestedTags) {
    return null;
  }
  const replacement = fixedTagSlug ? `/tag/${fixedTagSlug}` : '';
  const newUrl = input.fullPath.replace(`/tag/${input.requestedTags}`, replacement);
  return newUrl !== input.fullPath ? newUrl : null;
}

export type BlogRouteRedirect =
  | { readonly kind: 'single-blog'; readonly blogSlug: string }
  | { readonly kind: 'multi-tag'; readonly tag: string };

/**
 * The two redirects of the `blog` route (main.py:206-221), in Odoo's order:
 * a single existing blog redirects the index to it, and a GET with several
 * comma-separated tags keeps only the first one.
 */
export function planBlogRouteRedirect(input: {
  readonly blogRequested: boolean;
  readonly blogCount: number;
  readonly blogSlug: string;
  readonly tag?: string | null;
  readonly isGet: boolean;
}): BlogRouteRedirect | null {
  if (!input.blogRequested && input.blogCount === 1) {
    return { kind: 'single-blog', blogSlug: input.blogSlug };
  }
  if (input.tag && input.isGet && input.tag.split(',').length > 1) {
    return { kind: 'multi-tag', tag: input.tag.split(',')[0] ?? '' };
  }
  return null;
}

/** `_search_get_details` in models/website.py: which search types add blog.post. */
export function searchTypeIncludesBlog(searchType: string): boolean {
  return searchType === 'blogs' || searchType === 'blog_post' || searchType === 'all';
}
