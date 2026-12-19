import { describe, expect, test } from 'bun:test';

import {
  canonicalPath,
  containsDotSegments,
  decodeQuery,
  getBaseDomain,
  getCdnUrl,
  getClientActionUrl,
  getPlausibleShareUrl,
  getUniquePath,
  idnaUrl,
  imageUrl,
  isCanonicalUrl,
  isIndexableUrl,
  normalizeDomainUrl,
  normalizeHomepageUrl,
  normalizeUrlForUniquePath,
  parsePlausibleShareUrl,
  parseUrl,
  urlJoin,
  validateHomepageUrl,
} from '../index';

// Odoo 20 sources: addons/website/models/website.py, addons/website/tools.py,
// odoo/tools/urls.py.

describe('getUniquePath (website.py:1452-1476)', () => {
  test('an unused URL is returned unchanged', () => {
    expect(getUniquePath('/about', ['/contact'])).toBe('/about');
  });

  test('duplicates are suffixed with an incrementing counter', () => {
    expect(getUniquePath('/about', ['/about', '/about-1', '/about-2'])).toBe('/about-3');
  });

  test('only the first free counter wins', () => {
    expect(getUniquePath('/about', ['/about', '/about-2'])).toBe('/about-1');
  });

  test('accents are ignored when comparing, like the NFKD normalization', () => {
    expect(normalizeUrlForUniquePath('/café')).toBe('/cafe');
    expect(getUniquePath('/cafe', ['/café'])).toBe('/cafe-1');
  });

  test('empty URLs take part in the comparison', () => {
    expect(getUniquePath('', [''])).toBe('-1');
  });
});

describe('domain normalization (website.py:427-464)', () => {
  test('a scheme-less domain gets https and no trailing slash', () => {
    expect(normalizeDomainUrl('example.com/')).toBe('https://example.com');
    expect(normalizeDomainUrl('http://example.com//')).toBe('http://example.com');
  });

  test('the homepage URL only loses its trailing slashes', () => {
    expect(normalizeHomepageUrl('/shop/')).toBe('/shop');
    expect(normalizeHomepageUrl('/')).toBe('');
  });

  test('the homepage URL must be relative', () => {
    expect(validateHomepageUrl('/shop')).toBeNull();
    expect(validateHomepageUrl('')).toBeNull();
    expect(validateHomepageUrl('shop')).toBe('homepage-url-must-be-relative');
  });

  test('dot segments are detected after percent-decoding', () => {
    expect(containsDotSegments('/a/./b')).toBe(true);
    expect(containsDotSegments('/a/%2e%2e/b')).toBe(true);
    expect(containsDotSegments('/a/..b/c')).toBe(false);
  });
});

describe('getBaseDomain and idnaUrl (tools.py:174-191, website.py:541-560)', () => {
  test('the netloc is extracted and www. optionally stripped', () => {
    expect(getBaseDomain('https://www.example.com/shop?a=1')).toBe('www.example.com');
    expect(getBaseDomain('https://www.example.com/shop', true)).toBe('example.com');
    expect(getBaseDomain('')).toBe('');
  });

  test('indexable compares the IDNA domain, ignoring www, scheme and case', () => {
    expect(idnaUrl('https://www.Example.com/x')).toBe('example.com');
    expect(isIndexableUrl('https://www.example.com/x', 'http://example.com')).toBe(true);
    expect(isIndexableUrl('https://shop.example.com/x', 'http://example.com')).toBe(false);
  });
});

describe('imageUrl (website.py:1996-2001)', () => {
  test('the unique parameter is the 7 first hex chars of the sha512 of write_date', () => {
    expect(
      imageUrl({ model: 'website', id: 1, field: 'logo', writeDate: '2014-05-15 12:00:00' }),
    ).toBe('/web/image/website/1/logo?unique=aece24b');
  });

  test('a size is appended as a path segment', () => {
    expect(
      imageUrl({ model: 'website', id: 2, field: 'favicon', size: '256x256', writeDate: '' }),
    ).toBe('/web/image/website/2/favicon/256x256?unique=cf83e13');
  });
});

describe('getCdnUrl (website.py:2003-2013)', () => {
  const filters = ['^/[^/]+/static/', '^/web/(css|js)/'].join('\n');

  test('a matching URI is joined with the CDN URL', () => {
    expect(getCdnUrl('/web/css/x.css', 'https://cdn.example.com', filters)).toBe(
      'https://cdn.example.com/web/css/x.css',
    );
  });

  test('a non-matching URI is returned as-is', () => {
    expect(getCdnUrl('/shop', 'https://cdn.example.com', filters)).toBe('/shop');
    expect(getCdnUrl('', 'https://cdn.example.com', filters)).toBe('');
  });
});

describe('getPlausibleShareUrl (website.py:1489-1495)', () => {
  test('without a shared key there is no URL', () => {
    expect(
      getPlausibleShareUrl({ server: 'https://plausible.io', site: 'x', sharedKey: false }),
    ).toBe('');
  });

  test('the embed URL is joined to the server', () => {
    expect(
      getPlausibleShareUrl({ server: 'https://plausible.io', site: 'example.com', sharedKey: 'k' }),
    ).toBe('https://plausible.io/share/example.com?auth=k&embed=true&theme=system');
  });
});

describe('getClientActionUrl (website.py:2021-2029)', () => {
  test('path only by default', () => {
    expect(getClientActionUrl('/shop')).toBe('/odoo/action-website.website_preview?path=%2Fshop');
  });

  test('editor and debug parameters are appended in order', () => {
    expect(getClientActionUrl('/shop', true, 2)).toBe(
      '/odoo/action-website.website_preview?path=%2Fshop&enable_editor=1&debug=2',
    );
  });
});

describe('canonical URL (website.py:2044-2067)', () => {
  test('the homepage path is canonicalized to /', () => {
    expect(canonicalPath('/shop', '/shop')).toBe('/');
    expect(canonicalPath('/shop', '')).toBe('/shop');
  });

  test('canonical is an exact URL comparison', () => {
    expect(isCanonicalUrl('http://x/fr/shop', 'http://x/fr/shop')).toBe(true);
    expect(isCanonicalUrl('http://x/shop?b=2', 'http://x/shop?b=1')).toBe(false);
  });
});

describe('urlJoin (odoo/tools/urls.py:20-80)', () => {
  test('joins a relative URL below the base path', () => {
    expect(urlJoin('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
  });

  test('keeps a trailing base path slash', () => {
    expect(urlJoin('https://api.example.com/data/', '/?lang=fr')).toBe(
      'https://api.example.com/data/?lang=fr',
    );
  });

  test('an absolute extra URL must share scheme, host and base path', () => {
    expect(() => urlJoin('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow();
    expect(urlJoin('https://example.com/foo', 'https://example.com/foo/bar')).toBe(
      'https://example.com/foo/bar',
    );
  });

  test('dot segments are rejected', () => {
    expect(() => urlJoin('https://example.com/a', '../b')).toThrow('Dot segments');
  });
});

describe('parseUrl and decodeQuery', () => {
  test('parses scheme, netloc, path, query and fragment', () => {
    expect(parseUrl('http://localhost:8069/sub/slug-3?qs=1&qs=2#anchor')).toEqual({
      scheme: 'http',
      netloc: 'localhost:8069',
      path: '/sub/slug-3',
      query: 'qs=1&qs=2',
      fragment: 'anchor',
    });
    expect(parseUrl('/relative')).toEqual({
      scheme: '',
      netloc: '',
      path: '/relative',
      query: '',
      fragment: '',
    });
  });

  test('query items keep duplicates and plus-as-space', () => {
    expect(decodeQuery('a=1&a=2&b=x+y')).toEqual([
      ['a', '1'],
      ['a', '2'],
      ['b', 'x y'],
    ]);
  });
});

describe('parsePlausibleShareUrl (res_config_settings.py:117-125)', () => {
  test('the auth key comes from the query, the site from the path', () => {
    expect(parsePlausibleShareUrl('https://plausible.io/share/example.com?auth=secret')).toEqual({
      sharedKey: 'secret',
      site: 'example.com',
    });
  });

  test('non-http values are ignored', () => {
    expect(parsePlausibleShareUrl('not a url')).toBeNull();
    expect(parsePlausibleShareUrl('')).toBeNull();
  });
});
