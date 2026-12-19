// `website.page` pure decisions, ported from Odoo 20
// addons/website/models/website_page.py and
// addons/website/models/website_page_properties.py.

import { ilikeMatch, type DomainLeaf } from './domain';
import { getUniquePath, normalizeHomepageUrl } from './urls';

export interface PageRecord {
  id: number;
  url: string;
  websiteId: number | null;
  key: string;
}

/**
 * Whether a page is the website homepage: its URL equals the homepage URL, or
 * there is no homepage URL, the page belongs to the website and its URL is '/'
 * (website_page.py:83-87). Odoo evaluates
 * \`url == (homepage_url or page.website_id == website and '/')\`, where the
 * recordset comparison is truthy only when both website ids match.
 */
export function computeIsHomepage(input: {
  url: string;
  homepageUrl: string | false | null | undefined;
  pageWebsiteId: number | null;
  websiteId: number | null;
}): boolean {
  const target = input.homepageUrl || (input.pageWebsiteId === input.websiteId ? '/' : null);
  return target !== null && input.url === target;
}

/**
 * The most specific pages among \`pages\`: for each URL only the first page in
 * (url, not website_id) order, plus generic pages whose view key is unique
 * (website_page.py:117-138).
 */
export function getMostSpecificPages(pages: readonly PageRecord[]): number[] {
  const keyCounts = new Map<string, number>();
  for (const page of pages) {
    keyCounts.set(page.key, (keyCounts.get(page.key) ?? 0) + 1);
  }
  const sorted = [...pages].sort((left, right) => {
    if (left.url !== right.url) {
      return left.url < right.url ? -1 : 1;
    }
    return Number(!left.websiteId) - Number(!right.websiteId);
  });
  const ids: number[] = [];
  let previous: PageRecord | null = null;
  for (const page of sorted) {
    if (
      (!previous || page.url !== previous.url) &&
      (page.websiteId || keyCounts.get(page.key) === 1)
    ) {
      ids.push(page.id);
    }
    previous = page;
  }
  return ids;
}

/**
 * Walk the parent chain of a page and detect a circular hierarchy
 * (website_page.py:72-80). Returns the parent ids from the root to the direct
 * parent, like Odoo's reversed browse.
 */
export function computeParentIds(
  pageId: number,
  parentId: number | null | undefined,
  parentOf: (id: number) => number | null | undefined,
): { parentIds: number[]; circular: boolean } {
  const parentIds: number[] = [];
  let current = parentId ?? null;
  while (current) {
    if (current === pageId) {
      return { parentIds, circular: true };
    }
    parentIds.push(current);
    current = parentOf(current) ?? null;
  }
  return { parentIds: parentIds.reverse(), circular: false };
}

/**
 * Plan the URL update of a page (website_page.py:190-214): the new URL is made
 * unique, and when the page is written in the website default language the
 * website homepage URL follows the old page URL.
 */
export function planUrlUpdate(input: {
  currentUrl: string;
  newUrl: string;
  existingUrls: readonly string[];
  lang: string;
  websiteDefaultLang: string;
  homepageUrl: string | false;
}): { url: string; homepageUrl: string | false } {
  let url = input.newUrl;
  let homepageUrl = input.homepageUrl;
  if (input.currentUrl !== url) {
    url = getUniquePath(url, input.existingUrls);
    if (input.lang === input.websiteDefaultLang) {
      const normalized = input.currentUrl
        ? normalizeHomepageUrl(input.currentUrl)
        : input.currentUrl;
      if (homepageUrl === normalized) {
        homepageUrl = url;
      }
    }
  }
  return { url, homepageUrl };
}

export interface PageInfoRecord extends PageRecord {
  viewId: number;
  groupIds: number[];
  translations: Record<string, string>;
}

export interface PageInfo {
  id: number;
  url: string;
  websiteId: number | null;
  viewId: number;
  groupIds: number[];
}

/**
 * Find the page matching a request path (website_page.py:420-454): the first
 * page of the website (or generic) whose URL matches the path case-insensitively
 * with LIKE wildcards, in website_id ascending order (NULLs last); otherwise the
 * first page having a translated URL equal to the path, ignoring case.
 */
export function matchPageInfo(input: {
  requestPath: string;
  websiteId: number | null;
  pages: readonly PageInfoRecord[];
}): PageInfo | null {
  const inWebsite = input.pages
    .filter((page) => page.websiteId === null || page.websiteId === input.websiteId)
    .sort(
      (left, right) =>
        (left.websiteId ?? Number.POSITIVE_INFINITY) -
        (right.websiteId ?? Number.POSITIVE_INFINITY),
    );
  const toInfo = (page: PageInfoRecord): PageInfo => ({
    id: page.id,
    url: page.url,
    websiteId: page.websiteId,
    viewId: page.viewId,
    groupIds: page.groupIds,
  });
  const direct = inWebsite.find((page) => ilikeMatch(page.url, input.requestPath));
  if (direct) {
    return toInfo(direct);
  }
  const path = input.requestPath.toLowerCase();
  const otherLanguage = inWebsite.find((page) =>
    Object.values(page.translations).some((translation) => translation.toLowerCase() === path),
  );
  return otherLanguage ? toInfo(otherLanguage) : null;
}

/**
 * Whether a page response may be served (website_page.py:375-418): the visitor
 * is a designer or the page is visible, and the page is either website-specific
 * or the most specific view for its key.
 */
export function shouldServePage(input: {
  isDesigner: boolean;
  isVisible: boolean;
  pageWebsiteId: number | null;
  pageViewId: number;
  cachedTemplateId: number | null;
}): boolean {
  return (
    (input.isDesigner || input.isVisible) &&
    (Boolean(input.pageWebsiteId) || input.pageViewId === input.cachedTemplateId)
  );
}

/**
 * Unique template key, prefixed with the module (website by default) and
 * suffixed with a counter (website.py:1497-1520 `get_unique_key`). The caller
 * passes the keys already visible for the website.
 */
export function getUniqueKey(input: {
  value: string;
  templateModule?: string | false | null;
  existingKeys: readonly string[];
}): string {
  let base = input.value;
  if (input.templateModule) {
    base = `${input.templateModule}.${base}`;
  } else if (!base.startsWith('website.')) {
    base = `website.${base}`;
  }
  const existing = new Set(input.existingKeys);
  let candidate = base;
  let counter = 0;
  while (existing.has(candidate)) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}

/**
 * The menu lookup of a page: menus of the website below its main menu, matched
 * on page_id or URL (website_page_properties.py:30-45).
 */
export interface MenuLookup {
  websiteId: number;
  menuRootId: number;
  url: string;
  pageId: number | false;
}

export function getMenuLookup(input: {
  websiteId: number;
  menuRootId: number;
  url: string;
  targetIsPage: boolean;
  targetId?: number | false;
}): MenuLookup {
  return {
    websiteId: input.websiteId,
    menuRootId: input.menuRootId,
    url: input.url,
    pageId: input.targetIsPage && input.targetId ? input.targetId : false,
  };
}

/** The domain matching a menu lookup, kept as a leaf list (website_page_properties.py:30-45). */
export function getMenuDomain(lookup: MenuLookup): DomainLeaf[] {
  const domain: DomainLeaf[] = [
    ['website_id', '=', lookup.websiteId],
    ['id', 'child_of', lookup.menuRootId],
  ];
  if (lookup.pageId) {
    domain.push(['page_id', '=', lookup.pageId], ['url', '=', lookup.url]);
  } else {
    domain.push(['url', '=', lookup.url]);
  }
  return domain;
}

/**
 * Homepage flag of the page-properties form (website_page_properties.py:108-122):
 * the '/' route always counts as the homepage.
 */
export function computeIsHomepageProperties(input: {
  url: string;
  homepageUrl: string | false | null | undefined;
}): boolean {
  const homepage = input.homepageUrl || '/';
  return input.url === homepage || input.url === '/';
}

/**
 * Homepage flag of a page's properties (website_page_properties.py:223-227),
 * compared in the website default language.
 */
export function computeIsHomepagePage(input: {
  urlInDefaultLang: string;
  homepageUrl: string | false | null | undefined;
}): boolean {
  return input.urlInDefaultLang === (input.homepageUrl || '/');
}

/**
 * The homepage URL written by the page properties (website_page_properties.py:124-130):
 * the page URL when it is the homepage and not '/', false when it is not, and
 * no change for '/' (null).
 */
export function planHomepageUpdate(input: {
  isHomepage: boolean;
  url: string;
}): string | false | null {
  if (input.isHomepage) {
    return input.url && input.url !== '/' ? input.url : null;
  }
  return false;
}
