// Sitemap decisions of the Odoo 20 `website` addon
// (addons/website/models/ir_http.py, website.py and controllers/main.py).

import { createHash } from 'node:crypto';
import { escapeRegExp } from './domain';

export type SitemapDomain =
  | { kind: 'true' }
  | { kind: 'false' }
  | { kind: 'ilike'; field: string; value: string };

function stripSlashes(value: string): string {
  return value.replace(/^\/+/, '').replace(/\/+$/, '');
}

/** Remove every element of `expected` from `actual`, like unittest.util.unorderable_list_difference. */
function unorderableListDifference(
  expected: readonly string[],
  actual: readonly string[],
): string[] {
  const remaining = [...actual];
  for (const element of expected) {
    const index = remaining.indexOf(element);
    if (index !== -1) {
      remaining.splice(index, 1);
    }
  }
  return remaining;
}

/**
 * Convert a query string (which can contain a path) to a domain decision
 * (ir_http.py:25-36 `sitemap_qs2dom`): TRUE when the query is part of the
 * route, FALSE when several needles remain, an ilike on the single remaining
 * needle otherwise.
 */
export function sitemapQs2dom(
  queryString: string | null | undefined,
  route: string,
  field = 'name',
): SitemapDomain {
  if (queryString && !route.includes(queryString.toLowerCase())) {
    const needles = unorderableListDifference(
      stripSlashes(route).split('/'),
      stripSlashes(queryString).split('/'),
    );
    return needles.length === 1 ? { kind: 'ilike', field, value: needles[0] } : { kind: 'false' };
  }
  return { kind: 'true' };
}

export type ParameterKind = 'positional-only' | 'positional-or-keyword' | 'other';

/**
 * Whether a route can be enumerated (website.py:1707-1733
 * `rule_is_enumerable`): GET, http, public/none auth, website route, all
 * converters able to generate, and every mandatory positional argument having
 * a converter.
 */
export function isRuleEnumerable(input: {
  methods: readonly string[] | null | undefined;
  routingType: string;
  auth: string;
  website: boolean;
  converters: ReadonlyArray<{ name: string; hasGenerate: boolean }>;
  endpointParams: ReadonlyArray<{ name: string; kind: ParameterKind; hasDefault: boolean }>;
}): boolean {
  const methods = input.methods?.length ? input.methods : ['GET'];
  if (
    !(
      methods.includes('GET') &&
      input.routingType === 'http' &&
      (input.auth === 'none' || input.auth === 'public') &&
      input.website &&
      input.converters.every((converter) => converter.hasGenerate)
    )
  ) {
    return false;
  }
  const converterNames = new Set(input.converters.map((converter) => converter.name));
  return input.endpointParams.every(
    (param) => param.kind === 'other' || param.hasDefault || converterNames.has(param.name),
  );
}

/** Normalize a sitemap URL: keep '/' intact, drop other trailing slashes (website.py:1793-1795). */
export function normalizeSitemapUrl(url: string): string {
  return url === '/' ? '/' : url.replace(/\/+$/, '');
}

/** Python round(): half-to-even at the requested number of decimals. */
export function roundHalfEven(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const difference = scaled - floor;
  let rounded: number;
  if (Math.abs(difference - 0.5) < 1e-9) {
    rounded = floor % 2 === 0 ? floor : floor + 1;
  } else {
    rounded = Math.round(scaled);
  }
  return rounded / factor;
}

/**
 * Sitemap priority of a view (website.py:1763-1765): the Odoo priority divided
 * by 32, rounded to one decimal, capped at 1, and omitted for the default 16.
 */
export function sitemapPriority(viewPriority: number): number | undefined {
  if (viewPriority === 16) {
    return undefined;
  }
  return Math.min(roundHalfEven(viewPriority / 32, 1), 1);
}

export interface SitemapPageEntry {
  loc: string;
  id: number;
  name: string;
  priority?: number;
  lastmod?: string;
}

function toTimestamp(value: Date | string): number {
  if (value instanceof Date) {
    return value.getTime();
  }
  const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  return Date.parse(normalized);
}

/**
 * The sitemap entry of a website page (website.py:1753-1768): skipped when it
 * is the ignored custom homepage, with a priority unless default, and a
 * lastmod that is the latest of the page and view write dates.
 */
export function pageSitemapEntry(input: {
  url: string;
  id: number;
  name: string;
  viewPriority: number;
  pageWriteDate: Date | string | null;
  viewWriteDate: Date | string | null;
  homepageUrl: string;
  ignoreCustomHomepage: boolean;
}): SitemapPageEntry | null {
  if (input.ignoreCustomHomepage && input.homepageUrl === input.url) {
    return null;
  }
  const entry: SitemapPageEntry = { loc: input.url, id: input.id, name: input.name };
  const priority = sitemapPriority(input.viewPriority);
  if (priority !== undefined) {
    entry.priority = priority;
  }
  const timestamps = [input.pageWriteDate, input.viewWriteDate]
    .filter((value): value is Date | string => Boolean(value))
    .map(toTimestamp);
  if (timestamps.length) {
    entry.lastmod = new Date(Math.max(...timestamps)).toISOString().slice(0, 10);
  }
  return entry;
}

/** A menu is reachable when visible and pointing to a real page (website.py:2632-2637). */
export function isReachableMenu(input: { isVisible: boolean; url: string }): boolean {
  return (
    input.isVisible &&
    !['/', '', '#'].includes(input.url) &&
    !input.url.startsWith('/?') &&
    !input.url.startsWith('/#') &&
    !input.url.startsWith(' ')
  );
}

function matchesQuery(loc: string, queryString: string | null | undefined): boolean {
  return !queryString || loc.toLowerCase().includes(queryString.toLowerCase());
}

/**
 * The location listed by the sitemap index route (controllers/main.py:163-181
 * `sitemap_index`): '/' when a published homepage page exists, otherwise the
 * first reachable menu URL, filtered by the query string.
 */
export function sitemapIndexLoc(input: {
  hasPublishedHomepagePage: boolean;
  reachableMenuUrls: readonly string[];
  queryString?: string | null;
}): string[] {
  if (input.hasPublishedHomepagePage) {
    return matchesQuery('/', input.queryString) ? ['/'] : [];
  }
  const first = input.reachableMenuUrls[0];
  return first && matchesQuery(first, input.queryString) ? [first] : [];
}

/**
 * Number of sitemap files and size of the last one for a number of locations,
 * chunked by LOC_PER_SITEMAP (controllers/main.py:408-470).
 */
export function planSitemapChunks(
  locCount: number,
  perFile = 45000,
): { pageCount: number; lastPageSize: number } {
  if (locCount <= 0) {
    return { pageCount: 0, lastPageSize: 0 };
  }
  const pageCount = Math.ceil(locCount / perFile);
  return { pageCount, lastPageSize: locCount - (pageCount - 1) * perFile };
}

/** Whether a stored sitemap is still fresh (controllers/main.py:408-470, SITEMAP_CACHE_TIME). */
export function isSitemapCacheValid(input: {
  createDate: Date;
  now: Date;
  cacheHours?: number;
}): boolean {
  return (
    input.now.getTime() - input.createDate.getTime() < (input.cacheHours ?? 12) * 60 * 60 * 1000
  );
}

/** Base URL of the sitemaps of a website and request root (controllers/main.py:408-421). */
export function sitemapBaseUrl(input: { websiteId: number; urlRoot: string }): string {
  const hashed = createHash('md5').update(input.urlRoot).digest('hex').slice(0, 8);
  return `/sitemap-${input.websiteId}-${hashed}`;
}

/** Shell-style wildcard matching (Python fnmatch). */
export function fnmatch(name: string, pattern: string): boolean {
  let source = '^';
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    if (char === '*') {
      source += '.*';
    } else if (char === '?') {
      source += '.';
    } else if (char === '[') {
      const end = pattern.indexOf(']', index + 1);
      if (end === -1) {
        source += '\\[';
      } else {
        let content = pattern.slice(index + 1, end);
        if (content.startsWith('!')) {
          content = `^${content.slice(1)}`;
        }
        source += `[${content.replace(/\\/g, '\\\\')}]`;
        index = end;
      }
    } else {
      source += escapeRegExp(char);
    }
  }
  return new RegExp(`${source}$`, 's').test(name);
}

/**
 * Whether a controller URL is kept by a sitemap query string
 * (website.py:1843-1851): the query path parts must appear in order.
 */
export function controllerUrlMatches(input: {
  url: string;
  queryString: string | null | undefined;
}): boolean {
  if (!input.queryString) {
    return true;
  }
  const pattern = `*${input.queryString.split('/').join('*')}*`;
  return fnmatch(input.url.toLowerCase(), pattern.toLowerCase());
}
