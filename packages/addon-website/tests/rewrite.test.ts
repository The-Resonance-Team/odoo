import { describe, expect, test } from 'bun:test';

import {
  computeIsUrlFromExist,
  computeRewriteDisplayName,
  defaultRedirectType,
  findServedRedirect,
  generateRewriteName,
  rewriteNeedsRoutingInvalidation,
  validateRewrite,
} from '../index';

// Odoo 20 sources: addons/website/models/website_rewrite.py and ir_http.py.

describe('validateRewrite (website_rewrite.py:100-138)', () => {
  const base = {
    urlFrom: '/website/info',
    urlTo: '/new',
    redirectType: '301',
    existingRouteUrls: [],
    routeIsValid: true,
  };

  test('a valid redirect has no error', () => {
    expect(validateRewrite(base)).toBeNull();
  });

  test('the target is required for 301, 302 and 308', () => {
    expect(validateRewrite({ ...base, urlTo: '' })).toBe('url-to-empty');
    expect(validateRewrite({ ...base, redirectType: '404', urlTo: '' })).toBeNull();
  });

  test('a # URL is rejected on both sides', () => {
    expect(validateRewrite({ ...base, urlTo: '#anchor' })).toBe('url-must-not-start-hash');
    expect(validateRewrite({ ...base, urlFrom: '#anchor' })).toBe('url-must-not-start-hash');
  });

  test('the base URL of the target must differ from the source', () => {
    expect(validateRewrite({ ...base, urlTo: '/website/info' })).toBe('url-to-same-as-from');
    expect(validateRewrite({ ...base, urlTo: '/website/info#other' })).toBe('url-to-same-as-from');
  });

  test('a 308 target must start with /', () => {
    expect(validateRewrite({ ...base, redirectType: '308', urlTo: 'relative' })).toBe(
      'url-to-must-start-slash',
    );
  });

  test('a 308 keeps the route parameters on both sides', () => {
    expect(
      validateRewrite({ ...base, redirectType: '308', urlFrom: '/x/<int:id>', urlTo: '/y' }),
    ).toBe('url-to-missing-param');
    expect(
      validateRewrite({ ...base, redirectType: '308', urlFrom: '/x', urlTo: '/y/<int:id>' }),
    ).toBe('url-to-extra-param');
    expect(
      validateRewrite({
        ...base,
        redirectType: '308',
        urlFrom: '/x/<int:id>',
        urlTo: '/y/<int:id>',
      }),
    ).toBeNull();
  });

  test('a 308 cannot target the homepage nor an existing page', () => {
    expect(validateRewrite({ ...base, redirectType: '308', urlTo: '/' })).toBe('url-to-homepage');
    expect(
      validateRewrite({
        ...base,
        redirectType: '308',
        urlTo: '/existing',
        existingRouteUrls: ['/existing/'],
      }),
    ).toBe('url-to-existing-page');
  });

  test('an invalid route is reported', () => {
    expect(validateRewrite({ ...base, redirectType: '308', routeIsValid: false })).toBe(
      'url-to-invalid',
    );
  });
});

describe('rewrite names and defaults (website_rewrite.py:140-164)', () => {
  test('the generated name depends on the action', () => {
    expect(generateRewriteName({ urlFrom: '/x', urlTo: false, redirectType: '404' })).toBe(
      '/x not found',
    );
    expect(generateRewriteName({ urlFrom: '/x', urlTo: '/y', redirectType: '301' })).toBe(
      '/x to /y',
    );
    expect(computeRewriteDisplayName({ redirectType: '301', name: 'Move' })).toBe('301 - Move');
  });

  test('a rewrite without target defaults to 404, with target to 301', () => {
    expect(defaultRedirectType('/y')).toBe('301');
    expect(defaultRedirectType('')).toBe('404');
    expect(defaultRedirectType(false)).toBe('404');
  });

  test('only 404 and 308 rewrites change the routing map', () => {
    expect(rewriteNeedsRoutingInvalidation(['301', '302'])).toBe(false);
    expect(rewriteNeedsRoutingInvalidation(['301', '404'])).toBe(true);
    expect(rewriteNeedsRoutingInvalidation(['308'])).toBe(true);
  });
});

describe('findServedRedirect (ir_http.py:318-330)', () => {
  const candidate = (urlFrom: string, redirectType = '301', websiteId: number | null = null) => ({
    urlFrom,
    urlTo: '/target',
    redirectType,
    websiteId,
  });

  test('the request path matches with or without trailing slash and with query string', () => {
    expect(
      findServedRedirect({
        requestPath: '/shop/',
        requestUri: '/shop/',
        noslugPath: '/shop',
        currentWebsiteId: 1,
        candidates: [candidate('/shop')],
      })?.urlFrom,
    ).toBe('/shop');
    expect(
      findServedRedirect({
        requestPath: '/old',
        requestUri: '/old?x=1',
        noslugPath: '/old',
        currentWebsiteId: 1,
        candidates: [candidate('/old?x=1', '302')],
      })?.redirectType,
    ).toBe('302');
  });

  test('only 301 and 302 redirects are served', () => {
    expect(
      findServedRedirect({
        requestPath: '/shop',
        requestUri: '/shop',
        noslugPath: '/shop',
        currentWebsiteId: 1,
        candidates: [candidate('/shop', '308')],
      }),
    ).toBeNull();
  });

  test('the website domain is respected and the longest url_from wins', () => {
    expect(
      findServedRedirect({
        requestPath: '/shop',
        requestUri: '/shop',
        noslugPath: '/shop',
        currentWebsiteId: 1,
        candidates: [candidate('/shop', '301', 2)],
      }),
    ).toBeNull();
    expect(
      findServedRedirect({
        requestPath: '/shop',
        requestUri: '/shop',
        noslugPath: '/shop',
        currentWebsiteId: 1,
        candidates: [candidate('/shop', '301', 1)],
      })?.websiteId,
    ).toBe(1);
  });
});

describe('computeIsUrlFromExist (website_rewrite.py:79-92)', () => {
  test('a page or a controller route makes the URL exist', () => {
    expect(
      computeIsUrlFromExist({
        urlFrom: '/x',
        redirectType: '301',
        pageExists: () => true,
        routeExists: () => false,
      }),
    ).toBe(true);
    expect(
      computeIsUrlFromExist({
        urlFrom: '/x/',
        redirectType: '301',
        pageExists: () => false,
        routeExists: (url) => url === '/x',
      }),
    ).toBe(true);
  });

  test('other actions or no route do not exist', () => {
    expect(
      computeIsUrlFromExist({
        urlFrom: '/x',
        redirectType: '308',
        pageExists: () => true,
        routeExists: () => true,
      }),
    ).toBe(false);
    expect(
      computeIsUrlFromExist({
        urlFrom: '/x',
        redirectType: '301',
        pageExists: () => false,
        routeExists: () => false,
      }),
    ).toBe(false);
    expect(
      computeIsUrlFromExist({
        urlFrom: '',
        redirectType: '301',
        pageExists: () => true,
        routeExists: () => true,
      }),
    ).toBe(false);
  });
});
