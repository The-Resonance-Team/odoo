import { describe, expect, test } from 'bun:test';

import { SITEMAP_COUNTRY_DOMAIN, sitemapIndustryEntries } from '../index';

// Odoo source: odoo-old/addons/website_customer/controllers/main.py:35-52.

const INPUT = {
  industries: ['acme', 'other'],
  countries: ['belgium', 'france'],
};

describe('SITEMAP_COUNTRY_DOMAIN', () => {
  test('published assigned partners with a country (:46)', () => {
    expect(SITEMAP_COUNTRY_DOMAIN).toEqual([
      ['website_published', '=', true],
      ['assigned_partner_id', '!=', false],
      ['country_id', '!=', false],
    ]);
  });
});

describe('sitemapIndustryEntries', () => {
  test('without a query string every location is listed (:36-52)', () => {
    expect(sitemapIndustryEntries({ ...INPUT })).toEqual([
      { loc: '/customers' },
      { loc: '/customers/industry/acme' },
      { loc: '/customers/industry/other' },
      { loc: '/customers/country/belgium' },
      { loc: '/customers/country/france' },
    ]);
  });

  test('an empty query string behaves like no query string', () => {
    expect(sitemapIndustryEntries({ ...INPUT, qs: '' })).toHaveLength(5);
  });

  test('/customers matches every location because it is a prefix (:36, :43, :51)', () => {
    expect(sitemapIndustryEntries({ ...INPUT, qs: '/customers' })).toHaveLength(5);
  });

  test('the query string is a case-insensitive Python substring test', () => {
    expect(sitemapIndustryEntries({ ...INPUT, qs: 'ACME' })).toEqual([
      { loc: '/customers/industry/acme' },
    ]);
    expect(sitemapIndustryEntries({ ...INPUT, qs: 'COUNTRY/B' })).toEqual([
      { loc: '/customers/country/belgium' },
    ]);
  });

  test('a query string matching nothing lists nothing', () => {
    expect(sitemapIndustryEntries({ ...INPUT, qs: 'zzz' })).toEqual([]);
  });

  test('empty result lists leave only the customers page', () => {
    expect(sitemapIndustryEntries({ industries: [], countries: [], qs: '/customers' })).toEqual([
      { loc: '/customers' },
    ]);
  });
});
