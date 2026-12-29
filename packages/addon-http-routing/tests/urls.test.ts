// Ports of Odoo 20 addons/http_routing/models/ir_http.py URL tools
// (_is_multilang_url, _url_lang/_url_for, _url_localized).
import { describe, expect, test } from 'bun:test';

import { isMultilangUrl, urlFor, urlLang, urlLocalized } from '../index';
import type { EndpointResolver, RoutingEndpoint } from '../index';

describe('_is_multilang_url (ir_http.py:225-260)', () => {
  const websiteHttp: RoutingEndpoint = { routing: { type: 'http', website: true } };
  const resolver =
    (endpoint: RoutingEndpoint | null): EndpointResolver =>
    () =>
      endpoint;

  test('static and web paths are never multilang', () => {
    expect(isMultilangUrl('/static/src/x.js', ['en'], resolver(websiteHttp))).toBe(false);
    expect(isMultilangUrl('/web/content/1', ['en'], resolver(websiteHttp))).toBe(false);
  });

  test('an unmatched path is multilang', () => {
    expect(isMultilangUrl('/page/x', ['en'], resolver(null))).toBe(true);
  });

  test('a matched website http endpoint is multilang by default', () => {
    expect(isMultilangUrl('/shop', ['en'], resolver(websiteHttp))).toBe(true);
  });

  test('explicit multilang wins over the http default', () => {
    expect(
      isMultilangUrl(
        '/x',
        ['en'],
        resolver({ routing: { type: 'http', website: true, multilang: false } }),
      ),
    ).toBe(false);
    expect(
      isMultilangUrl(
        '/x',
        ['en'],
        resolver({ routing: { type: 'json', website: true, multilang: true } }),
      ),
    ).toBe(true);
  });

  test('non-website or non-http endpoints are not multilang', () => {
    expect(
      isMultilangUrl('/x', ['en'], resolver({ routing: { type: 'http', website: false } })),
    ).toBe(false);
    expect(
      isMultilangUrl('/x', ['en'], resolver({ routing: { type: 'json', website: true } })),
    ).toBe(false);
  });

  test('a language prefix is stripped before resolving', () => {
    let seen = '';
    isMultilangUrl('/fr/shop', ['fr'], (path) => {
      seen = path;
      return null;
    });
    expect(seen).toBe('/shop');
  });

  test('query string without the fragment reaches the resolver', () => {
    const seen: (string | null)[] = [];
    isMultilangUrl('/x?a=1#b', ['en'], (path, query) => {
      expect(path).toBe('/x');
      seen.push(query);
      return null;
    });
    expect(seen).toEqual(['a=1']);
  });

  test('resolver errors count as not multilang', () => {
    expect(
      isMultilangUrl('/x', ['en'], () => {
        throw new Error('boom');
      }),
    ).toBe(false);
  });
});

const urlLangBase = {
  contextLang: 'en_US',
  requestPath: '/mockrequest',
  langUrlCodes: ['en', 'fr'],
  urlCodeByCode: { en_US: 'en', fr_FR: 'fr' },
  defaultUrlCode: 'en',
  isMultilang: () => true,
};

describe('_url_lang / _url_for (ir_http.py:167-222)', () => {
  test('the Odoo [lang] placeholder case (test_lang_url.py:30-32)', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: '', langCode: '[lang]' })).toBe(
      '/[lang]/mockrequest',
    );
  });

  test('adds a non-default language', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: '/contactus', langCode: 'fr_FR' })).toBe(
      '/fr/contactus',
    );
    expect(urlFor({ ...urlLangBase, pathOrUri: '/contactus', contextLang: 'fr_FR' })).toBe(
      '/fr/contactus',
    );
  });

  test('keeps the default language out of the path when not forced', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: '/contactus' })).toBe('/contactus');
    // forcing includes the default language
    expect(urlLang({ ...urlLangBase, pathOrUri: '/contactus', langCode: 'en_US' })).toBe(
      '/en/contactus',
    );
  });

  test('removes the default language already in the path', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: '/en/contactus' })).toBe('/contactus');
  });

  test('leaves a non-default language in the path when not forced', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: '/fr/contactus' })).toBe('/fr/contactus');
  });

  test('replaces the language when forced', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: '/en/contactus', langCode: 'fr_FR' })).toBe(
      '/fr/contactus',
    );
  });

  test('root path gets no trailing slash after the language', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: '/', langCode: 'fr_FR' })).toBe('/fr');
  });

  test('query string is preserved', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: '/en/shop?a=1' })).toBe('/shop?a=1');
  });

  test('one installed language is left alone unless forced', () => {
    const single = {
      ...urlLangBase,
      langUrlCodes: ['en'],
      urlCodeByCode: { en_US: 'en' },
    };
    expect(urlLang({ ...single, pathOrUri: '/fr/x' })).toBe('/fr/x');
  });

  test('absolute and network URLs are untouched', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: 'https://example.com/x' })).toBe(
      'https://example.com/x',
    );
    expect(urlLang({ ...urlLangBase, pathOrUri: '//example.com/x' })).toBe('//example.com/x');
  });

  test('no rewrite when the content is not multilang', () => {
    expect(urlLang({ ...urlLangBase, pathOrUri: '/fr/x', isMultilang: () => false })).toBe('/fr/x');
  });
});

describe('_url_localized (ir_http.py:108-164)', () => {
  const base = {
    requestPath: '/mockrequest',
    langUrlCode: 'fr',
    isDefaultLang: false,
  };

  test('prefixes a non-default language after rebuilding the path', () => {
    expect(urlLocalized({ ...base, url: '/shop/x', rebuiltPath: '/shop/mon-telephone-14' })).toBe(
      '/fr/shop/mon-telephone-14',
    );
  });

  test('no prefix for the default language, unless forced', () => {
    expect(
      urlLocalized({ ...base, isDefaultLang: true, url: '/shop/x', rebuiltPath: '/shop/x' }),
    ).toBe('/shop/x');
    expect(
      urlLocalized({
        ...base,
        isDefaultLang: true,
        forceDefaultLang: true,
        url: '/shop/x',
        rebuiltPath: '/shop/x',
      }),
    ).toBe('/fr/shop/x');
  });

  test('root path is just the language', () => {
    expect(urlLocalized({ ...base, url: '/', rebuiltPath: '/' })).toBe('/fr');
  });

  test('query string is kept', () => {
    expect(urlLocalized({ ...base, url: '/x?a=1', rebuiltPath: '/x' })).toBe('/fr/x?a=1');
  });

  test('falls back to the request path and query', () => {
    expect(urlLocalized({ ...base, queryString: 'a=1', rebuiltPath: null })).toBe(
      '/fr/mockrequest?a=1',
    );
  });

  test('unbuilt paths are quoted like url_quote_plus', () => {
    expect(
      urlLocalized({ ...base, isDefaultLang: true, url: '/a b/~x?q=1', rebuiltPath: null }),
    ).toBe('/a+b/~x?q=1');
  });

  test('canonical domain joins the localized path', () => {
    expect(
      urlLocalized({
        ...base,
        isDefaultLang: true,
        url: '/contactus',
        rebuiltPath: '/contactus',
        canonicalDomain: 'https://site2.example',
      }),
    ).toBe('https://site2.example/contactus');
    expect(
      urlLocalized({
        ...base,
        isDefaultLang: true,
        url: '/contactus',
        rebuiltPath: '/contactus',
        canonicalDomain: 'https://site2.example/base',
      }),
    ).toBe('https://site2.example/contactus');
  });
});
