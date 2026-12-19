import { describe, expect, test } from 'bun:test';

import {
  controllerUrlMatches,
  fnmatch,
  isReachableMenu,
  isRuleEnumerable,
  isSitemapCacheValid,
  normalizeSitemapUrl,
  pageSitemapEntry,
  planSitemapChunks,
  roundHalfEven,
  sitemapBaseUrl,
  sitemapIndexLoc,
  sitemapPriority,
  sitemapQs2dom,
} from '../index';

// Odoo 20 sources: addons/website/models/ir_http.py, website.py and
// controllers/main.py.

describe('sitemapQs2dom (ir_http.py:25-36)', () => {
  test('no query string is TRUE', () => {
    expect(sitemapQs2dom(null, '/shop')).toEqual({ kind: 'true' });
    expect(sitemapQs2dom('', '/shop')).toEqual({ kind: 'true' });
  });

  test('a query already in the route is TRUE', () => {
    expect(sitemapQs2dom('shop', '/shop')).toEqual({ kind: 'true' });
    expect(sitemapQs2dom('/SHOP', '/shop')).toEqual({ kind: 'true' });
  });

  test('one remaining needle is an ilike on the field', () => {
    expect(sitemapQs2dom('/shop/product', '/shop')).toEqual({
      kind: 'ilike',
      field: 'name',
      value: 'product',
    });
    expect(sitemapQs2dom('product', '/shop', 'url')).toEqual({
      kind: 'ilike',
      field: 'url',
      value: 'product',
    });
  });

  test('several remaining needles are FALSE', () => {
    expect(sitemapQs2dom('blog/post', '/shop')).toEqual({ kind: 'false' });
  });
});

describe('isRuleEnumerable (website.py:1707-1733)', () => {
  const valid = {
    methods: ['GET'],
    routingType: 'http',
    auth: 'public',
    website: true,
    converters: [{ name: 'model', hasGenerate: true }],
    endpointParams: [
      { name: 'self', kind: 'other' as const, hasDefault: false },
      { name: 'model', kind: 'positional-or-keyword' as const, hasDefault: false },
      { name: 'page', kind: 'positional-or-keyword' as const, hasDefault: true },
    ],
  };

  test('a GET website http route with converters is enumerable', () => {
    expect(isRuleEnumerable(valid)).toBe(true);
    expect(isRuleEnumerable({ ...valid, methods: null })).toBe(true);
    expect(isRuleEnumerable({ ...valid, auth: 'none' })).toBe(true);
  });

  test('the route must be GET, http, public and website', () => {
    expect(isRuleEnumerable({ ...valid, methods: ['POST'] })).toBe(false);
    expect(isRuleEnumerable({ ...valid, routingType: 'jsonrpc' })).toBe(false);
    expect(isRuleEnumerable({ ...valid, auth: 'user' })).toBe(false);
    expect(isRuleEnumerable({ ...valid, website: false })).toBe(false);
    expect(
      isRuleEnumerable({ ...valid, converters: [{ name: 'model', hasGenerate: false }] }),
    ).toBe(false);
  });

  test('every mandatory positional argument needs a converter', () => {
    expect(
      isRuleEnumerable({
        ...valid,
        endpointParams: [{ name: 'missing', kind: 'positional-only', hasDefault: false }],
      }),
    ).toBe(false);
    expect(
      isRuleEnumerable({
        ...valid,
        endpointParams: [
          { name: 'missing', kind: 'positional-only', hasDefault: false },
          { name: 'missing', kind: 'positional-only', hasDefault: true },
        ],
      }),
    ).toBe(false);
    expect(
      isRuleEnumerable({
        ...valid,
        endpointParams: [{ name: 'model', kind: 'positional-only', hasDefault: false }],
      }),
    ).toBe(true);
  });
});

describe('normalizeSitemapUrl (website.py:1793-1795)', () => {
  test('keeping / intact and stripping other trailing slashes', () => {
    expect(normalizeSitemapUrl('/')).toBe('/');
    expect(normalizeSitemapUrl('/shop/')).toBe('/shop');
    expect(normalizeSitemapUrl('/shop//')).toBe('/shop');
    expect(normalizeSitemapUrl('/shop')).toBe('/shop');
  });
});

describe('roundHalfEven', () => {
  test('Python round() rounds halves to the even digit', () => {
    expect(roundHalfEven(0.25, 1)).toBe(0.2);
    expect(roundHalfEven(0.75, 1)).toBe(0.8);
    expect(roundHalfEven(1.25, 1)).toBe(1.2);
    expect(roundHalfEven(2.5, 0)).toBe(2);
    expect(roundHalfEven(3.5, 0)).toBe(4);
    expect(roundHalfEven(2.8125, 1)).toBe(2.8);
  });
});

describe('sitemapPriority (website.py:1763-1765)', () => {
  test('the default priority 16 is omitted', () => {
    expect(sitemapPriority(16)).toBeUndefined();
  });

  test('priority is divided by 32, rounded half-even, capped at 1', () => {
    expect(sitemapPriority(8)).toBe(0.2);
    expect(sitemapPriority(24)).toBe(0.8);
    expect(sitemapPriority(32)).toBe(1);
    expect(sitemapPriority(48)).toBe(1);
    expect(sitemapPriority(90)).toBe(1);
  });
});

describe('pageSitemapEntry (website.py:1753-1768)', () => {
  const base = {
    url: '/test-page',
    id: 4,
    name: 'Test Page',
    viewPriority: 16,
    pageWriteDate: '2014-05-15 12:00:00',
    viewWriteDate: '2002-05-06 12:00:00',
    homepageUrl: '',
    ignoreCustomHomepage: false,
  };

  test('the lastmod is the latest of the page and view write dates', () => {
    expect(pageSitemapEntry(base)).toEqual({
      loc: '/test-page',
      id: 4,
      name: 'Test Page',
      lastmod: '2014-05-15',
    });
    expect(
      pageSitemapEntry({
        ...base,
        pageWriteDate: '2002-05-06 12:00:00',
        viewWriteDate: '2015-10-01 12:00:00',
      }),
    ).toEqual({ loc: '/test-page', id: 4, name: 'Test Page', lastmod: '2015-10-01' });
  });

  test('a non-default priority is included, missing dates are ignored', () => {
    expect(
      pageSitemapEntry({ ...base, viewPriority: 24, pageWriteDate: null, viewWriteDate: null }),
    ).toEqual({
      loc: '/test-page',
      id: 4,
      name: 'Test Page',
      priority: 0.8,
    });
  });

  test('the custom homepage is skipped when ignored', () => {
    expect(
      pageSitemapEntry({ ...base, url: '/home', homepageUrl: '/home', ignoreCustomHomepage: true }),
    ).toBeNull();
    expect(
      pageSitemapEntry({
        ...base,
        url: '/home',
        homepageUrl: '/home',
        ignoreCustomHomepage: false,
      }),
    ).not.toBeNull();
  });
});

describe('isReachableMenu (website.py:2632-2637)', () => {
  test('a visible menu with a real URL is reachable', () => {
    expect(isReachableMenu({ isVisible: true, url: '/shop' })).toBe(true);
  });

  test('invisible and placeholder URLs are not', () => {
    for (const url of ['/', '', '#', '/?a=1', '/#anchor', ' /shop']) {
      expect(isReachableMenu({ isVisible: true, url })).toBe(false);
    }
    expect(isReachableMenu({ isVisible: false, url: '/shop' })).toBe(false);
  });
});

describe('sitemapIndexLoc (controllers/main.py:163-181)', () => {
  test('a published homepage page yields /', () => {
    expect(
      sitemapIndexLoc({ hasPublishedHomepagePage: true, reachableMenuUrls: ['/shop'] }),
    ).toEqual(['/']);
    expect(
      sitemapIndexLoc({
        hasPublishedHomepagePage: true,
        reachableMenuUrls: ['/shop'],
        queryString: 'x',
      }),
    ).toEqual([]);
  });

  test('otherwise the first reachable menu URL matching the query', () => {
    expect(
      sitemapIndexLoc({ hasPublishedHomepagePage: false, reachableMenuUrls: ['/shop', '/blog'] }),
    ).toEqual(['/shop']);
    expect(
      sitemapIndexLoc({
        hasPublishedHomepagePage: false,
        reachableMenuUrls: ['/shop', '/blog'],
        queryString: 'SHOP',
      }),
    ).toEqual(['/shop']);
    expect(
      sitemapIndexLoc({
        hasPublishedHomepagePage: false,
        reachableMenuUrls: ['/shop', '/blog'],
        queryString: 'BLOG',
      }),
    ).toEqual([]);
    expect(sitemapIndexLoc({ hasPublishedHomepagePage: false, reachableMenuUrls: [] })).toEqual([]);
  });
});

describe('sitemap files (controllers/main.py:408-470)', () => {
  test('locations are chunked by 45000', () => {
    expect(planSitemapChunks(0)).toEqual({ pageCount: 0, lastPageSize: 0 });
    expect(planSitemapChunks(1)).toEqual({ pageCount: 1, lastPageSize: 1 });
    expect(planSitemapChunks(45000)).toEqual({ pageCount: 1, lastPageSize: 45000 });
    expect(planSitemapChunks(45001)).toEqual({ pageCount: 2, lastPageSize: 1 });
    expect(planSitemapChunks(90000)).toEqual({ pageCount: 2, lastPageSize: 45000 });
  });

  test('the cache lives 12 hours', () => {
    const now = new Date('2026-01-01T12:00:00Z');
    expect(isSitemapCacheValid({ createDate: new Date('2026-01-01T11:00:00Z'), now })).toBe(true);
    expect(isSitemapCacheValid({ createDate: new Date('2025-12-31T23:59:00Z'), now })).toBe(false);
    expect(
      isSitemapCacheValid({ createDate: new Date('2026-01-01T10:30:00Z'), now, cacheHours: 1 }),
    ).toBe(false);
  });

  test('the base URL hashes the request root', () => {
    expect(sitemapBaseUrl({ websiteId: 1, urlRoot: 'http://localhost:8069/' })).toBe(
      '/sitemap-1-7fde46d2',
    );
  });
});

describe('fnmatch and controllerUrlMatches (website.py:1843-1851)', () => {
  test('shell wildcards', () => {
    expect(fnmatch('shop/product', '*shop*product*')).toBe(true);
    expect(fnmatch('blog', '*shop*')).toBe(false);
    expect(fnmatch('a/b', 'a?b')).toBe(true);
    expect(fnmatch('a', '[abc]')).toBe(true);
    expect(fnmatch('d', '[abc]')).toBe(false);
  });

  test('the query path parts must appear in order in the URL', () => {
    expect(controllerUrlMatches({ url: '/anything', queryString: null })).toBe(true);
    expect(controllerUrlMatches({ url: '/shop/product/1', queryString: 'shop/product' })).toBe(
      true,
    );
    expect(controllerUrlMatches({ url: '/blog/post', queryString: 'shop/product' })).toBe(false);
    expect(controllerUrlMatches({ url: '/SHOP', queryString: 'shop' })).toBe(true);
  });
});
