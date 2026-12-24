// Pure ports of the forum search details and list filters.
// Source: odoo-old/addons/website_forum/models/forum_forum.py (pinned
// 67611077d3ee):389-409, models/forum_post.py:948-1007,
// models/forum_tag.py:91-112 and controllers/website_forum.py:99-118,
// :218-278, :326-348. Searches and rendering stay in the caller.

export type DomainLeaf = string | readonly [field: string, operator: string, value: unknown];
export type Domain = readonly DomainLeaf[];

export interface SearchMapping {
  readonly name: string;
  readonly type: string;
  readonly match?: boolean;
  readonly truncate?: boolean;
}

export interface SearchDetail {
  readonly model: string;
  readonly baseDomain: readonly Domain[];
  readonly searchFields: readonly string[];
  readonly fetchFields: readonly string[];
  readonly mapping: Readonly<Record<string, SearchMapping>>;
  readonly icon: string;
  readonly order: string;
  readonly groupName: string;
  readonly sequence?: number;
}

export interface ForumSearchDetailValues {
  readonly order: string;
  readonly groupName: string;
  readonly websiteDomain: Domain;
}

/** `forum.forum._search_get_detail` (forum_forum.py:389-409). */
export function forumSearchDetail(values: ForumSearchDetailValues): SearchDetail {
  return {
    model: 'forum.forum',
    baseDomain: [values.websiteDomain],
    searchFields: ['name', 'tag_ids.name', 'description'],
    fetchFields: ['id', 'name', 'description'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'website_url', type: 'text', truncate: false },
      image_url: { name: 'image_url', type: 'html' },
      tags: { name: 'tag_ids', type: 'tags', match: true },
      description: { name: 'description', type: 'text', truncate: true, match: true },
    },
    icon: 'forum',
    order: values.order.includes('name desc') ? 'name desc, id desc' : 'name asc, id desc',
    groupName: values.groupName,
    sequence: 120,
  };
}

export interface PostSearchOptions {
  readonly forumId?: number | false | null;
  readonly tagIds?: readonly number[] | null;
  readonly filters?: string | null;
  readonly my?: string | null;
  readonly createUid?: number | false | null;
  readonly includeAnswers?: boolean;
  readonly sorting?: string | null;
  readonly userId: number;
  readonly partnerId: number;
}

export interface PostSearchDetailValues {
  readonly websiteDomain: Domain;
  readonly options: PostSearchOptions;
  readonly order: string;
  readonly groupName: string;
}

/** `forum.post._search_get_detail` (forum_post.py:948-1007). */
export function postSearchDetail(values: PostSearchDetailValues): SearchDetail {
  const options = values.options;
  const domain: DomainLeaf[] = [...values.websiteDomain];
  domain.push(['state', '=', 'active'], ['can_view', '=', true]);
  if (!options.includeAnswers) {
    domain.push(['parent_id', '=', false]);
  }
  if (options.forumId) {
    domain.push(['forum_id', '=', options.forumId]);
  }
  if (options.tagIds?.length) {
    domain.push(['tag_ids', 'in', options.tagIds]);
  }
  if (options.filters === 'unanswered') {
    domain.push(['child_ids', '=', false]);
  } else if (options.filters === 'solved') {
    domain.push(['has_validated_answer', '=', true]);
  } else if (options.filters === 'unsolved') {
    domain.push(['has_validated_answer', '=', false]);
  }
  if (options.createUid) {
    domain.push(['create_uid', '=', options.createUid]);
  }
  switch (options.my) {
    case 'followed':
      domain.push(['message_partner_ids', '=', options.partnerId]);
      break;
    case 'tagged':
      domain.push(['tag_ids.message_partner_ids', '=', options.partnerId]);
      break;
    case 'favourites':
      domain.push(['user_favourite', '=', true]);
      break;
    case 'upvoted':
      domain.push(['vote_ids.user_id', '=', options.userId]);
      break;
    default:
      break;
  }
  return {
    model: 'forum.post',
    baseDomain: [domain],
    searchFields: ['name', 'tag_ids.name'],
    fetchFields: ['id', 'name', 'website_url'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'website_url', type: 'text', truncate: false },
      search_item_metadata: {
        name: 'created_by',
        type: 'text',
        truncate: false,
        match: true,
      },
      image_url: { name: 'image_url', type: 'html' },
      tags: { name: 'tag_ids', type: 'tags', match: true },
    },
    icon: 'forum',
    order: normalizeSearchOrder(options.sorting ?? values.order),
    groupName: values.groupName,
    sequence: 110,
  };
}

/** The `is_published` filter of both search details. */
export function normalizeSearchOrder(order: string): string {
  if (!order.includes('is_published')) {
    return order;
  }
  return order
    .split(',')
    .filter((part) => !part.includes('is_published'))
    .join(',');
}

export interface TagSearchDetailValues {
  readonly order: string;
  readonly forumIds?: readonly number[] | null;
  readonly searchDomain?: Domain | null;
  readonly groupName: string;
}

/** `forum.tag._search_get_detail` (forum_tag.py:91-112). */
export function tagSearchDetail(values: TagSearchDetailValues): SearchDetail {
  const baseDomain: Domain[] = [];
  if (values.forumIds?.length) {
    baseDomain.push(
      values.searchDomain !== null && values.searchDomain !== undefined
        ? values.searchDomain
        : [['forum_id', 'in', values.forumIds]],
    );
  }
  return {
    model: 'forum.tag',
    baseDomain,
    searchFields: ['name'],
    fetchFields: ['id', 'name', 'website_url'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'website_url', type: 'text', truncate: false },
    },
    icon: 'label',
    order: normalizeSearchOrder(values.order),
    groupName: values.groupName,
  };
}

export interface ForumPostSearchOptionsValues {
  readonly forumId?: number | false | null;
  readonly tagId?: number | false | null;
  readonly filters?: string | null;
  readonly my?: string | null;
  readonly createUid?: number | false;
  readonly includeAnswers?: boolean;
  readonly noFuzzy?: boolean;
}

export interface ForumPostSearchOptions {
  readonly allowFuzzy: boolean;
  readonly createUid: number | false;
  readonly filters: string | null;
  readonly forum: string | null;
  readonly includeAnswers: boolean;
  readonly my: string | null;
  readonly tag: string | null;
}

/** `_get_forum_post_search_options` (controller :99-118). */
export function forumPostSearchOptions(
  values: ForumPostSearchOptionsValues,
): ForumPostSearchOptions {
  return {
    allowFuzzy: !values.noFuzzy,
    createUid: values.createUid ?? false,
    filters: values.filters ?? null,
    forum: values.forumId ? String(values.forumId) : null,
    includeAnswers: values.includeAnswers ?? false,
    my: values.my ?? null,
    tag: values.tagId ? String(values.tagId) : null,
  };
}

/** `tag_read` domain (controller :218-229). */
export function tagReadDomain(forumId: number, query: string): Domain {
  return [
    ['forum_id', '=', forumId],
    ['name', '=ilike', `${query}%`],
  ];
}

/** `tags` tag_char validation (controller :232-246); the BadRequest message. */
export function tagCharError(tagChar: string): string | null {
  if (tagChar.length > 1 || (tagChar && !/^\p{L}$/u.test(tagChar))) {
    return `Bad "tag_char" value "${tagChar}"`;
  }
  return null;
}

/** `tags` order (controller :249): by posts when filtering a character. */
export function tagListOrder(tagChar: string): string {
  return tagChar ? 'posts_count DESC' : 'name';
}

export interface TagListDomainValues {
  readonly forumId: number;
  readonly filters: string;
  readonly addFollowerFilter?: boolean;
}

/** `tags` domain (controller :247-253). */
export function tagListDomain(values: TagListDomainValues): Domain {
  const domain: DomainLeaf[] = [
    ['forum_id', '=', values.forumId],
    ['posts_count', values.filters === 'unused' ? '=' : '>', 0],
  ];
  if (values.filters === 'followed' && values.addFollowerFilter) {
    domain.push(['is_follower', '=', true]);
  }
  return domain;
}

/** `tags` filter validation (controller :267-270). */
export function tagFiltersError(filters: string): string | null {
  if (['all', 'followed', 'most_used', 'unused'].includes(filters)) {
    return null;
  }
  return `Bad "filters" value "${filters}".`;
}

/** `tags` sidebar characters (controller :271-275): the All entry then alnum letters. */
export function tagFirstCharsList(
  firstChars: readonly string[],
  allLabel: string,
): (readonly [label: string, value: string])[] {
  const list: (readonly [string, string])[] = firstChars
    .filter((char) => /^[\p{L}\p{N}]$/u.test(char))
    .map((char) => [char, char.toLowerCase()] as const);
  return [[allLabel, ''], ...list];
}

/** `tags` character filter (controller :276-278): case-insensitive prefix. */
export function filterTagsByChar<T extends { readonly name: string }>(
  tags: readonly T[],
  tagChar: string,
): T[] {
  if (!tagChar) {
    return [...tags];
  }
  const lower = tagChar.toLowerCase();
  const upper = tagChar.toUpperCase();
  return tags.filter((tag) => tag.name.startsWith(lower) || tag.name.startsWith(upper));
}

export interface QuestionVisibilityValues {
  readonly state: string;
  readonly userKarma: number;
  readonly karmaPost: number;
  readonly isCreator: boolean;
}

/** `question` (:326-348): pending posts are hidden from low-karma non-authors. */
export function questionVisible(values: QuestionVisibilityValues): boolean {
  return !(values.state === 'pending' && values.userKarma < values.karmaPost && !values.isCreator);
}
