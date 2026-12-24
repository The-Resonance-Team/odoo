// blog.post search detail and the tag grouping of the blog listing.
// Sources (pinned odoo-old 20.0 checkout, commit 67611077d3ee):
//   addons/website_blog/models/website_blog.py  _search_get_detail :332-382
//   addons/website_blog/controllers/main.py     _prepare_blog_values :143-150

/** One ORM domain leaf: [field, operator, value]. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

export interface BlogSearchTag {
  readonly id: number;
  readonly name: string;
  readonly categoryId: number | null;
}

export interface BlogPostDomainOptions {
  /** The website domain, already built by the caller (website.website_domain()). */
  readonly websiteDomain?: readonly DomainLeaf[];
  readonly blogId?: number | null;
  /** Tags of the current filter, grouped by their category id. */
  readonly tagIdsByCategory?: ReadonlyMap<number, readonly number[]> | null;
  readonly dateBegin?: string | null;
  readonly dateEnd?: string | null;
  readonly state?: 'published' | 'unpublished' | 'scheduled' | null;
  readonly isDesigner: boolean;
}

/**
 * The domain of `_search_get_detail` (:332-365) and the state part of
 * `_prepare_blog_values` (main.py:83-106). Tags of one category are ORed and
 * categories are ANDed (one `tag_ids in ...` leaf each). A designer without a
 * known state gets no publication filter at all.
 */
export function buildBlogPostDomain(options: BlogPostDomainOptions): DomainLeaf[] {
  const domain: DomainLeaf[] = [...(options.websiteDomain ?? [])];
  if (options.blogId) {
    domain.push(['blog_id', '=', options.blogId]);
  }
  if (options.tagIdsByCategory) {
    for (const ids of options.tagIdsByCategory.values()) {
      domain.push(['tag_ids', 'in', [...ids]]);
    }
  }
  if (options.dateBegin && options.dateEnd) {
    domain.push(['published_date', '>=', options.dateBegin]);
    domain.push(['published_date', '<=', options.dateEnd]);
  }
  if (options.isDesigner) {
    if (options.state === 'published') {
      domain.push(['website_published', '=', true]);
    } else if (options.state === 'unpublished') {
      domain.push(['website_published', '=', false]);
      domain.push(['publish_on', '=', false]);
    } else if (options.state === 'scheduled') {
      domain.push(['publish_on', '!=', false]);
    }
  } else {
    domain.push(['website_published', '=', true]);
  }
  return domain;
}

/** Tags of one category are ORed: group a tag list by category id. */
export function groupTagIdsByCategory(tags: readonly BlogSearchTag[]): Map<number, number[]> {
  const byCategory = new Map<number, number[]>();
  for (const tag of tags) {
    if (tag.categoryId === null) {
      continue;
    }
    const ids = byCategory.get(tag.categoryId);
    if (ids) {
      ids.push(tag.id);
    } else {
      byCategory.set(tag.categoryId, [tag.id]);
    }
  }
  return byCategory;
}

export interface BlogTagCategory {
  readonly id: number;
  readonly name: string;
}

/** Python's plain string sort on the upper-cased name. */
function compareUpperName(left: string, right: string): number {
  const a = left.toUpperCase();
  const b = right.toUpperCase();
  return a < b ? -1 : a > b ? 1 : 0;
}

export interface GroupedTags {
  readonly tagsByCategory: Map<number, BlogSearchTag[]>;
  readonly tagCategory: BlogTagCategory[];
  readonly otherTags: BlogSearchTag[];
}

/**
 * `_prepare_blog_values` tag grouping (main.py:143-150): category groups
 * sorted by upper-case name, categories sorted by upper-case name and
 * uncategorized tags sorted the same way.
 */
export function groupTagsByCategory(
  tags: readonly BlogSearchTag[],
  categories: readonly BlogTagCategory[],
): GroupedTags {
  const groupIds = new Set(
    tags.map((tag) => tag.categoryId).filter((id): id is number => id !== null),
  );
  const tagsByCategory = new Map<number, BlogSearchTag[]>();
  for (const tag of tags) {
    if (tag.categoryId === null) {
      continue;
    }
    const group = tagsByCategory.get(tag.categoryId);
    if (group) {
      group.push(tag);
    } else {
      tagsByCategory.set(tag.categoryId, [tag]);
    }
  }
  for (const group of tagsByCategory.values()) {
    group.sort((left, right) => compareUpperName(left.name, right.name));
  }
  const tagCategory = categories
    .filter((category) => groupIds.has(category.id))
    .sort((left, right) => compareUpperName(left.name, right.name));
  const otherTags = tags
    .filter((tag) => tag.categoryId === null)
    .sort((left, right) => compareUpperName(left.name, right.name));
  return { tagsByCategory, tagCategory, otherTags };
}
export interface BlogPostSearchDetail {
  readonly model: 'blog.post';
  readonly baseDomain: DomainLeaf[];
  readonly searchFields: readonly string[];
  readonly fetchFields: readonly string[];
  readonly mapping: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly icon: 'rss_feed';
  readonly groupName: string;
  readonly sequence: number;
}

/**
 * `_search_get_detail` (website_blog.py:332-382) given the already resolved
 * ids: the domain plus the static search fields, fetch fields, mapping, icon,
 * group name (English source) and sequence.
 */
export function blogPostSearchDetail(
  options: BlogPostDomainOptions & { readonly groupName?: string },
): BlogPostSearchDetail {
  return {
    model: 'blog.post',
    baseDomain: buildBlogPostDomain(options),
    searchFields: ['name', 'author_name', 'tag_ids.name', 'content'],
    fetchFields: ['name', 'website_url', 'author_name', 'content'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'website_url', type: 'text', truncate: false },
      search_item_metadata: { name: 'author_name', type: 'text', match: true },
      image_url: { name: 'image_url', type: 'html' },
      tags: { name: 'tag_ids', type: 'tags', match: true },
      description: { name: 'content', type: 'text', html: true, match: true },
    },
    icon: 'rss_feed',
    groupName: options.groupName ?? 'Blog Articles',
    sequence: 60,
  };
}
