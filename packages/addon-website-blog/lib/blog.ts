// blog.blog pure behavior.
// Source: odoo-old/addons/website_blog/models/website_blog.py :29-139
// (pinned 20.0 checkout, commit 67611077d3ee).

/** `_default_sequence` (:31-32): the search is order=sequence desc limit 1. */
export function computeDefaultSequence(sequences: readonly number[]): number {
  return (sequences.length ? Math.max(...sequences) : 0) + 1;
}

/** `_compute_website_url` (:45-50): '/blog/<slug>'. */
export function computeBlogWebsiteUrl(slug: string): string {
  return `/blog/${slug}`;
}

/** `_compute_blog_post_count` (:52-54): `len(blog_post_ids)`. */
export function computeBlogPostCount(postIds: readonly unknown[]): number {
  return postIds.length;
}

export interface BlogActiveWritePlan {
  readonly active: boolean;
  readonly postIds: readonly number[];
}

/**
 * `write` (:56-65): archiving/unarchiving a blog does the same to its posts.
 * Returns null when `active` is not part of the values. The caller performs
 * the search (active_test=False) and the writes.
 */
export function planBlogActiveWrite<T extends Record<string, unknown>>(
  values: T,
  postIds: readonly number[],
): BlogActiveWritePlan | null {
  if (values.active === undefined) {
    return null;
  }
  return { active: values.active === true, postIds };
}

/**
 * `message_post` (:67-76): a reply to the "Presentation Published" message is
 * posted as a note so channel followers are not notified. Ids are opaque.
 */
export function replySubtype<Id>(input: {
  readonly hasParent: boolean;
  readonly parentSubtype: Id | null;
  readonly publishedSubtype: Id;
  readonly noteSubtype: Id;
  readonly subtype: Id | null;
}): Id | null {
  if (input.hasParent && input.parentSubtype === input.publishedSubtype) {
    return input.noteSubtype;
  }
  return input.subtype;
}

export interface BlogTagRow {
  readonly blogId: number;
  readonly tagId: number;
  readonly frequency: number;
}

export interface GroupBlogTagsOptions {
  readonly blogIds: readonly number[];
  readonly join?: boolean;
  readonly minLimit?: number;
}

/**
 * `all_tags` (:78-110): the pure part after the SQL read. Rows are the SQL
 * result (blog_id, count, tag_id) ordered by count desc, so per-blog tag order
 * is preserved; `join` returns the union as an id-ordered list, mirroring
 * `BlogTag.browse(set)`. Rows below `min_limit` are dropped.
 */
export function groupBlogTags(
  rows: readonly BlogTagRow[],
  options: GroupBlogTagsOptions,
): Map<number, number[]> | number[] {
  const { blogIds, join = false, minLimit = 1 } = options;
  const tagByBlog = new Map<number, number[]>(blogIds.map((id) => [id, []]));
  const allTags = new Set<number>();
  for (const row of rows) {
    if (row.frequency < minLimit) {
      continue;
    }
    if (join) {
      allTags.add(row.tagId);
    } else {
      tagByBlog.get(row.blogId)?.push(row.tagId);
    }
  }
  if (join) {
    return [...allTags].sort((left, right) => left - right);
  }
  return tagByBlog;
}

export interface BreadcrumbItem {
  readonly name: string;
  readonly url: string;
}

/**
 * `_get_breadcrumb_items` of blog.post (website_blog.py:441-449): the blog
 * index crumbs (or the plain parent items without a blog), then the post on a
 * detail page.
 */
export function buildBlogPostBreadcrumbs(input: {
  readonly parentItems?: readonly BreadcrumbItem[];
  readonly blog?: { readonly name: string; readonly websiteUrl: string } | null;
  readonly isDetailPage: boolean;
  readonly postName?: string;
  readonly postUrl?: string;
}): BreadcrumbItem[] {
  const parentItems = [...(input.parentItems ?? [])];
  const items = input.blog
    ? buildBlogBreadcrumbs(parentItems, {
        name: input.blog.name,
        websiteUrl: input.blog.websiteUrl,
      })
    : parentItems;
  if (input.isDetailPage && input.postName !== undefined) {
    items.push({ name: input.postName, url: input.postUrl ?? '' });
  }
  return items;
}

/**
 * `_get_breadcrumb_items` (:127-139): the parent items, then "Blog Posts"
 * at /blog, then the blog itself on a detail page.
 */
export function buildBlogBreadcrumbs(
  parentItems: readonly BreadcrumbItem[],
  input: {
    readonly name: string;
    readonly websiteUrl: string;
    readonly isDetailPage?: boolean;
  },
): BreadcrumbItem[] {
  const items = [...parentItems, { name: 'Blog Posts', url: '/blog' }];
  if (input.isDetailPage) {
    items.push({ name: input.name, url: input.websiteUrl });
  }
  return items;
}
