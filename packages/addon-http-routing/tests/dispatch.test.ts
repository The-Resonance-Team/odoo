// Ports of Odoo 20 addons/http_routing/models/ir_http.py pre-dispatch helpers
// (_pre_dispatch slug redirect, _frontend_pre_dispatch).
import { describe, expect, test } from 'bun:test';

import { planFrontendDispatch, planSlugRedirect } from '../index';
import type { SlugRedirectInput } from '../index';

describe('_frontend_pre_dispatch (ir_http.py:529-536)', () => {
  test('always updates the context, refreshes a stale cookie', () => {
    expect(planFrontendDispatch('fr_FR', 'fr_FR')).toEqual({
      context: { lang: 'fr_FR' },
      setCookie: null,
    });
    expect(planFrontendDispatch('fr_FR', 'en_US')).toEqual({
      context: { lang: 'fr_FR' },
      setCookie: { name: 'frontend_lang', value: 'fr_FR' },
    });
    expect(planFrontendDispatch('fr_FR', null)).toEqual({
      context: { lang: 'fr_FR' },
      setCookie: { name: 'frontend_lang', value: 'fr_FR' },
    });
  });
});

describe('_pre_dispatch slug redirect (ir_http.py:497-527)', () => {
  const base: SlugRedirectInput = {
    method: 'GET',
    builtPath: '/shop/egg-1',
    currentPath: '/shop/1',
    langUrlCode: 'en',
    isDefaultLang: true,
  };

  test('redirects to the slugged path (301)', () => {
    expect(planSlugRedirect(base)).toEqual({ location: '/shop/egg-1', code: 301 });
  });

  test('only GET and HEAD', () => {
    expect(planSlugRedirect({ ...base, method: 'POST' })).toBeNull();
    expect(planSlugRedirect({ ...base, method: 'HEAD' })).toEqual({
      location: '/shop/egg-1',
      code: 301,
    });
  });

  test('equal paths after unquoting do not redirect', () => {
    expect(
      planSlugRedirect({ ...base, builtPath: '/shop/a%20b-1', currentPath: '/shop/a b-1' }),
    ).toBeNull();
    expect(
      planSlugRedirect({ ...base, builtPath: '/shop/a+b-1', currentPath: '/shop/a b-1' }),
    ).toBeNull();
  });

  test('a non-default language prefixes the path', () => {
    expect(planSlugRedirect({ ...base, isDefaultLang: false, langUrlCode: 'fr' })).toEqual({
      location: '/fr/shop/egg-1',
      code: 301,
    });
  });

  test('the query string is appended', () => {
    expect(planSlugRedirect({ ...base, queryString: 'a=1&b=2' })).toEqual({
      location: '/shop/egg-1?a=1&b=2',
      code: 301,
    });
  });

  test('a missing built path is not a redirect', () => {
    expect(planSlugRedirect({ ...base, builtPath: null })).toBeNull();
  });
});
