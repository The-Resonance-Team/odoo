// Search helpers of the Odoo 20 `website` addon
// (addons/website/tools.py, addons/website/models/mixins.py,
// addons/website/models/website_page.py and website.py).

import { escapeRegExp, type DomainLeaf } from './domain';

/**
 * Limited Levenshtein-ish distance, ported from tools.py:12-47 `distance`.
 * Returns -1 when the distance exceeds the limit.
 */
export function distance(s1 = '', s2 = '', limit = 4): number {
  const BIG = 100000;
  let first = s1;
  let second = s2;
  if (first.length > second.length) {
    [first, second] = [second, first];
  }
  const l1 = first.length;
  const l2 = second.length;
  if (l2 - l1 > limit) {
    return -1;
  }
  const boundary = Math.min(l1, limit) + 1;
  let p: number[] = Array.from({ length: l1 + 1 }, (_, index) => (index < boundary ? index : BIG));
  let d: number[] = new Array(l1 + 1).fill(BIG);
  for (let j = 1; j <= l2; j += 1) {
    const char = second[j - 1];
    d[0] = j;
    const rangeMin = Math.max(1, j - limit);
    const rangeMax = Math.min(l1, j + limit);
    if (rangeMin > 1) {
      d[rangeMin - 1] = BIG;
    }
    for (let i = rangeMin; i <= rangeMax; i += 1) {
      if (first[i - 1] === char) {
        d[i] = p[i - 1];
      } else {
        d[i] = 1 + Math.min(d[i - 1], p[i], p[i - 1]);
      }
    }
    [p, d] = [d, p];
  }
  return p[l1] <= limit ? p[l1] : -1;
}

/**
 * Similarity score between two strings, ported from tools.py:50-68.
 * Odoo divides by the length of the first string; empty inputs are guarded
 * here with -1 (Odoo would raise a ZeroDivisionError).
 */
export function similarityScore(s1: string, s2: string): number {
  if (!s1.length || !s2.length) {
    return -1;
  }
  const dist = distance(s1, s2);
  if (dist === -1) {
    return -1;
  }
  const set1 = new Set(s1);
  const intersection = [...set1].filter((char) => s2.includes(char)).length;
  let score = intersection / set1.size;
  score -= dist / s1.length;
  const symmetricDifference =
    [...set1].filter((char) => !s2.includes(char)).length +
    [...new Set(s2)].filter((char) => !set1.has(char)).length;
  score -= symmetricDifference / (s1.length + s2.length);
  return score;
}

/**
 * Split a text around the term matches (mixins.py:861-877
 * `_split_for_highlight`): the parts keep the matched text, and the flag tells
 * whether anything matched. Multi-word terms match each word independently,
 * case-insensitively.
 */
export function splitForHighlight(
  text: string | null | undefined,
  term: string | null | undefined,
): {
  parts: string[];
  hasHighlight: boolean;
} {
  if (!text || !term) {
    return { parts: [text ?? ''], hasHighlight: false };
  }
  const pattern = term.trim().split(/\s+/).filter(Boolean).map(escapeRegExp).join('|');
  if (!pattern) {
    return { parts: [text], hasHighlight: false };
  }
  const parts = text.split(new RegExp(`(${pattern})`, 'i'));
  return { parts, hasHighlight: parts.length > 1 };
}

/**
 * Minimum number of matching terms for a search expression
 * (mixins.py:879-889 `_search_get_matching_threshold`).
 */
export function searchMatchingThreshold(numberOfTerms: number): number {
  return numberOfTerms < 5 ? numberOfTerms - 1 : numberOfTerms - 2;
}

export type SearchStrategy = { kind: 'all-terms' } | { kind: 'threshold'; threshold: number };

/**
 * How a search expression is turned into a domain (mixins.py:891-943): up to
 * two terms every term must match a field, above that the matching threshold
 * applies.
 */
export function searchStrategy(numberOfTerms: number): SearchStrategy {
  return numberOfTerms <= 2
    ? { kind: 'all-terms' }
    : { kind: 'threshold', threshold: searchMatchingThreshold(numberOfTerms) };
}

/** All case-insensitive occurrences of the search words in a text (website_page.py:341-350). */
export function findSearchMatches(text: string, search: string): string[] {
  const pattern = search.split(/\s+/).filter(Boolean).map(escapeRegExp).join('|');
  if (!pattern) {
    return [];
  }
  return text.match(new RegExp(`(?:${pattern})`, 'gi')) ?? [];
}

/**
 * The text filter of a page search result (website_page.py:341-350): the words
 * must appear in the name, URL or plain text of the page.
 */
export function matchesPageSearch(input: {
  name: string;
  url: string;
  plainText: string;
  search: string;
}): boolean {
  return (
    findSearchMatches(`${input.name} ${input.url} ${input.plainText}`, input.search).length > 0
  );
}

/** Exclude a page that cannot be read when it is not published (website_page.py:334-339). */
export function isPageSearchCandidate(input: {
  websitePublished: boolean;
  canReadPage: boolean;
  canReadView: boolean;
}): boolean {
  return input.websitePublished || (input.canReadPage && input.canReadView);
}

export interface PageSearchAccess {
  websiteIds: readonly number[];
  onlyPublishedIndexed: boolean;
  excludedVisibilities: string[];
  groupIds: number[];
}

/**
 * The reinforced page search domain for non-designers
 * (website_page.py:273-310 `_search_get_detail`): published and indexed pages,
 * no password page, no connected page for the public user, and the user group
 * restriction.
 */
export function pageSearchAccess(input: {
  websiteIds: readonly number[];
  isDesigner: boolean;
  isPublicUser: boolean;
  userGroupIds: readonly number[];
}): PageSearchAccess {
  if (input.isDesigner) {
    return {
      websiteIds: input.websiteIds,
      onlyPublishedIndexed: false,
      excludedVisibilities: [],
      groupIds: [],
    };
  }
  return {
    websiteIds: input.websiteIds,
    onlyPublishedIndexed: true,
    excludedVisibilities: input.isPublicUser ? ['password', 'connected'] : ['password'],
    groupIds: [...input.userGroupIds],
  };
}

/** The website.page search mapping (website_page.py:291-309). */
export function websitePageSearchDetail(): {
  model: 'website.page';
  searchFields: string[];
  fetchFields: string[];
  mapping: Record<
    string,
    { name: string; type: string; match?: boolean; truncate?: boolean; html?: boolean }
  >;
  icon: string;
  groupName: string;
  sequence: number;
  requiresSudo: boolean;
} {
  return {
    model: 'website.page',
    searchFields: ['name', 'url', 'arch_db'],
    fetchFields: ['id', 'name', 'url', 'arch'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'url', type: 'text', truncate: false },
      description: { name: 'arch', type: 'text', html: true, match: true },
    },
    icon: 'description',
    groupName: 'Pages',
    sequence: 10,
    requiresSudo: true,
  };
}

/**
 * The header search scopes: the website search type and its options
 * (website.py:2212-2271). Returns the scope descriptor selected by type.
 */
export function headerSearchScope(input: {
  searchType: string;
  orderBy: string;
  limit: number;
  availableTypes: readonly string[];
}): { type: string; orderBy: string; limit: number } | null {
  if (!input.availableTypes.includes(input.searchType)) {
    return null;
  }
  return { type: input.searchType, orderBy: input.orderBy, limit: input.limit };
}

/** Base domain leaves of a website-scoped search (website.py:2223-2240). */
export function websiteSearchDomain(websiteIds: readonly number[]): DomainLeaf {
  return ['website_id', 'in', [false, ...websiteIds]];
}
