import { describe, expect, test } from 'bun:test';

import {
  buildBreadcrumbJsonld,
  buildJsonld,
  buildPostalAddressJsonld,
  computeIsSeoOptimized,
  defaultWebsiteMeta,
  getWebsiteMeta,
  getWebsiteMetaI18nValue,
  prepareOrganizationJsonld,
  renderJsonld,
  stripUrlOrigin,
  toIsoDatetime,
} from '../index';

// Odoo 20 sources: addons/website/models/mixins.py and website.py.

describe('computeIsSeoOptimized (mixins.py:33-36)', () => {
  test('title, description and keywords are all required', () => {
    expect(computeIsSeoOptimized({ title: 'T', description: 'D', keywords: 'K' })).toBe(true);
    expect(computeIsSeoOptimized({ title: 'T', description: 'D', keywords: '' })).toBe(false);
    expect(computeIsSeoOptimized({ title: '', description: 'D', keywords: 'K' })).toBe(false);
  });
});

describe('defaultWebsiteMeta (mixins.py:37-69)', () => {
  const defaults = {
    websiteName: 'My Website',
    recordName: 'About',
    hasSocialDefaultImage: false,
    domain: 'https://example.com',
    requestUrlRoot: 'http://localhost:8069',
    requestPath: '/about',
    urlFor: (path: string) => path,
    imageUrl: (field: 'logo' | 'social_default_image') => `/web/image/website/1/${field}`,
  };

  test('the record name prefixes the website name', () => {
    const meta = defaultWebsiteMeta(defaults);
    expect(meta.default_opengraph).toEqual({
      'og:type': 'website',
      'og:title': 'About | My Website',
      'og:site_name': 'My Website',
      'og:url': 'https://example.com/about',
      'og:image': '/web/image/website/1/logo',
    });
    expect(meta.default_twitter).toEqual({ 'twitter:card': 'summary_large_image' });
  });

  test('a record without name keeps the website name', () => {
    expect(
      defaultWebsiteMeta({ ...defaults, recordName: null }).default_opengraph['og:title'],
    ).toBe('My Website');
  });

  test('the social default image replaces the logo', () => {
    expect(
      defaultWebsiteMeta({ ...defaults, hasSocialDefaultImage: true }).default_opengraph[
        'og:image'
      ],
    ).toBe('/web/image/website/1/social_default_image');
  });

  test('the request root is used without a website domain', () => {
    expect(defaultWebsiteMeta({ ...defaults, domain: false }).default_opengraph['og:url']).toBe(
      'http://localhost:8069/about',
    );
  });
});

describe('stripUrlOrigin (mixins.py:82-85)', () => {
  test('only path, query and fragment remain', () => {
    expect(stripUrlOrigin('https://cdn.example.com/img.png?x=1#frag')).toBe('/img.png?x=1#frag');
    expect(stripUrlOrigin('/already/relative')).toBe('/already/relative');
    expect(stripUrlOrigin('img.png')).toBe('img.png');
  });
});

describe('getWebsiteMeta (mixins.py:71-97)', () => {
  const defaultMeta = {
    default_opengraph: {
      'og:type': 'website',
      'og:title': 'About | My Website',
      'og:url': 'https://example.com/about',
      'og:image': '/web/image/website/1/logo',
    },
    default_twitter: { 'twitter:card': 'summary_large_image' },
    default_meta_description: 'Default description',
  };

  test('custom values replace the defaults and the image is absolutized', () => {
    const meta = getWebsiteMeta({
      rootUrl: 'http://localhost:8069',
      defaultMeta,
      metaTitle: 'Custom title',
      metaDescription: 'Custom description',
      metaOgImg: false,
      urlFor: (url) => url,
    });
    expect(meta.opengraph_meta['og:title']).toBe('Custom title');
    expect(meta.opengraph_meta['og:description']).toBe('Custom description');
    expect(meta.opengraph_meta['og:image']).toBe('http://localhost:8069/web/image/website/1/logo');
    expect(meta.twitter_meta['twitter:image']).toBe(
      'http://localhost:8069/web/image/website/1/logo',
    );
    expect(meta.meta_description).toBe('Custom description');
    expect(meta.default_meta_description).toBe('Default description');
  });

  test('a custom og image loses its origin before being joined', () => {
    const meta = getWebsiteMeta({
      rootUrl: 'http://localhost:8069',
      defaultMeta,
      metaTitle: false,
      metaDescription: false,
      metaOgImg: 'https://cdn.example.com/custom.png',
      urlFor: (url) => url,
    });
    expect(meta.opengraph_meta['og:image']).toBe('http://localhost:8069/custom.png');
    expect(meta.meta_description).toBe('Default description');
  });

  test('the urlFor localization is applied to the image', () => {
    const meta = getWebsiteMeta({
      rootUrl: 'http://localhost:8069',
      defaultMeta,
      metaTitle: false,
      metaDescription: false,
      metaOgImg: false,
      urlFor: (url) => `/fr${url}`,
    });
    expect(meta.opengraph_meta['og:image']).toBe(
      'http://localhost:8069/fr/web/image/website/1/logo',
    );
  });
});

describe('getWebsiteMetaI18nValue (mixins.py:133-143)', () => {
  const base = {
    fieldName: 'website_meta_description',
    langCode: 'fr_FR',
    fieldExists: true,
    isTranslated: true,
    isStored: true,
    value: 'English',
    translations: { website_meta_description: { fr_FR: 'Français' } },
  };

  test('a stored translated field reads the translation', () => {
    expect(getWebsiteMetaI18nValue(base)).toBe('Français');
    expect(getWebsiteMetaI18nValue({ ...base, translations: {} })).toBe('');
  });

  test('a non-translated field returns its value', () => {
    expect(getWebsiteMetaI18nValue({ ...base, isTranslated: false })).toBe('English');
    expect(getWebsiteMetaI18nValue({ ...base, isStored: false })).toBe('English');
  });

  test('no language or unknown field returns empty', () => {
    expect(getWebsiteMetaI18nValue({ ...base, langCode: '' })).toBe('');
    expect(getWebsiteMetaI18nValue({ ...base, fieldExists: false })).toBe('');
  });
});

describe('breadcrumb JSON-LD (mixins.py:356-377)', () => {
  test('items are absolute and positioned from 1', () => {
    expect(
      buildBreadcrumbJsonld({
        items: [
          ['Home', '/'],
          ['Shop', '/shop'],
        ],
        baseUrl: 'https://example.com',
        urlFor: (url) => url,
      }),
    ).toEqual({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://example.com/' },
        { '@type': 'ListItem', position: 2, name: 'Shop', item: 'https://example.com/shop' },
      ],
    });
  });
});

describe('buildJsonld (mixins.py:325-344)', () => {
  test('no schema is false', () => {
    expect(buildJsonld({ schemas: [] })).toBe(false);
    expect(buildJsonld({ schemas: [false, null] })).toBe(false);
  });

  test('falsy schemas are dropped and the breadcrumb is appended from 2 items', () => {
    expect(
      buildJsonld({
        schemas: [{ '@type': 'Organization' }, false, { '@type': 'CollectionPage' }],
        breadcrumbItems: [
          ['Home', '/'],
          ['Shop', '/shop'],
        ],
        baseUrl: 'https://example.com',
      }),
    ).toEqual({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Organization' },
        { '@type': 'CollectionPage' },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://example.com/' },
            { '@type': 'ListItem', position: 2, name: 'Shop', item: 'https://example.com/shop' },
          ],
        },
      ],
    });
  });

  test('a single breadcrumb item is not appended', () => {
    expect(
      buildJsonld({ schemas: [{ '@type': 'Organization' }], breadcrumbItems: [['Home', '/']] }),
    ).toEqual({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization' }] });
  });
});

describe('buildPostalAddressJsonld (mixins.py:428-447)', () => {
  test('filled fields are kept in schema order', () => {
    expect(
      buildPostalAddressJsonld({
        street: '1 Main St',
        street2: 'Suite 2',
        city: ' Springfield ',
        zip: '12345',
        stateCode: 'IL',
        countryCode: 'US',
      }),
    ).toEqual({
      '@type': 'PostalAddress',
      streetAddress: '1 Main St, Suite 2',
      addressLocality: ' Springfield ',
      postalCode: '12345',
      addressRegion: 'IL',
      addressCountry: 'US',
    });
  });

  test('an empty address is an empty object', () => {
    expect(buildPostalAddressJsonld({})).toEqual({});
  });
});

describe('toIsoDatetime (mixins.py:449-466)', () => {
  test('datetimes are UTC with seconds precision, dates are kept', () => {
    expect(toIsoDatetime(new Date('2014-05-15T12:00:00Z'))).toBe('2014-05-15T12:00:00+00:00');
    expect(toIsoDatetime('2014-05-15')).toBe('2014-05-15');
    expect(toIsoDatetime(null)).toBeNull();
  });
});

describe('renderJsonld (mixins.py:325-344, odoo.tools.json.scriptsafe)', () => {
  test('the graph is serialized with Python spacing and script-safe escapes', () => {
    const graph = buildJsonld({ schemas: [{ '@type': 'Organization', name: 'a<b&c' }] });
    expect(renderJsonld(graph)).toBe(
      '{"@context": "https://schema.org", "@graph": [{"@type": "Organization", "name": "a\\u003cb\\u0026c"}]}',
    );
  });

  test('false stays false', () => {
    expect(renderJsonld(false)).toBe(false);
  });
});

describe('prepareOrganizationJsonld (website.py:2704-2715)', () => {
  test('the organization payload is anchored on the base URL', () => {
    expect(
      prepareOrganizationJsonld({
        baseUrl: 'https://example.com',
        name: 'My Website',
        websiteId: 2,
      }),
    ).toEqual({
      '@type': 'Organization',
      '@id': 'https://example.com/#organization',
      name: 'My Website',
      url: 'https://example.com',
      logo: 'https://example.com/web/image/website/2/logo',
    });
  });
});
