import { describe, expect, test } from 'bun:test';

import {
  computeShortUrlHost,
  visitPageStatisticsAction,
  type BaseUrlRecord,
  type CompanyRef,
  type WebsiteRef,
} from '../index';

// Odoo 20 sources:
//   website_links/models/link_tracker.py:11-25 (the addon behavior)
//   link_tracker/models/link_tracker.py:92-95 (the overridden base compute)
//   website/models/ir_model.py:9-47 (get_base_url)
//   website_links/tests/test_link_tracker.py:41-84 (the scenarios)

const website1: WebsiteRef = {
  id: 1,
  domain: 'https://maincompany.odoo.com',
  companyId: 1,
};
const website2: WebsiteRef = {
  id: 2,
  domain: 'https://secondarycompany.odoo.com',
  companyId: 2,
};
const company1: CompanyRef = { id: 1, website: website1 };
const company2: CompanyRef = { id: 2, website: website2 };
const tracker: BaseUrlRecord = { model: 'link.tracker' };
const webBaseUrl = 'https://web.example.com';

describe('computeShortUrlHost (website_links/models/link_tracker.py:19-25)', () => {
  test('uses the current website domain when it belongs to the company', () => {
    // test_link_tracker.py:46-51: link_1.short_url starts with website_1.domain.
    expect(
      computeShortUrlHost({ currentWebsite: website1, company: company1, tracker, webBaseUrl }),
    ).toBe('https://maincompany.odoo.com/r/');
  });

  test('uses the company website domain when the current website differs', () => {
    // test_link_tracker.py:53-59: the user company is company_2 while the
    // context website is website_1, so website_2.domain wins.
    expect(
      computeShortUrlHost({ currentWebsite: website1, company: company2, tracker, webBaseUrl }),
    ).toBe('https://secondarycompany.odoo.com/r/');
  });

  test('uses the tracker base URL when no website resolves from context', () => {
    // test_link_tracker.py:61-66: link_3.short_url starts with web.base.url.
    expect(
      computeShortUrlHost({ currentWebsite: null, company: company1, tracker, webBaseUrl }),
    ).toBe('https://web.example.com/r/');
  });

  test('the no-website fallback concatenates, unlike urljoin', () => {
    // link_tracker.py:92-95 sets get_base_url() + '/r/' by plain addition.
    expect(
      computeShortUrlHost({
        currentWebsite: null,
        company: company1,
        tracker,
        webBaseUrl: 'https://web.example.com/',
      }),
    ).toBe('https://web.example.com//r/');
  });

  test('uses the context website, not another website of the same company', () => {
    // test_link_tracker.py:68-84: company_1.website_id is website_1 while the
    // context serves website_3.
    const website3: WebsiteRef = {
      id: 3,
      domain: 'https://maincompany-second-site.odoo.com',
      companyId: 1,
    };
    expect(
      computeShortUrlHost({
        currentWebsite: website3,
        company: { id: 1, website: website1 },
        tracker,
        webBaseUrl,
      }),
    ).toBe('https://maincompany-second-site.odoo.com/r/');
  });

  test('falls through to the company website when the current website has no domain', () => {
    // website/models/ir_model.py:30-32 returns domain or super(); super()
    // then reaches the company website at :45-46.
    const noDomainWebsite: WebsiteRef = { id: 4, domain: false, companyId: 1 };
    expect(
      computeShortUrlHost({
        currentWebsite: noDomainWebsite,
        company: company1,
        tracker,
        webBaseUrl,
      }),
    ).toBe('https://maincompany.odoo.com/r/');
  });

  test('a company without a website domain falls back to the current website', () => {
    // res.company has no company_id field, so :39-43 accepts the current
    // website even when it belongs to another company.
    expect(
      computeShortUrlHost({
        currentWebsite: website1,
        company: { id: 2 },
        tracker,
        webBaseUrl,
      }),
    ).toBe('https://maincompany.odoo.com/r/');
  });

  test('prefers the tracker website over web.base.url', () => {
    // get_base_url :33-34 for a record with a website_id field.
    const trackerWithWebsite: BaseUrlRecord = {
      model: 'link.tracker',
      website: { id: 5, domain: 'https://tracker-site.example.com', companyId: 3 },
    };
    expect(
      computeShortUrlHost({
        currentWebsite: null,
        company: company1,
        tracker: trackerWithWebsite,
        webBaseUrl,
      }),
    ).toBe('https://tracker-site.example.com/r/');
  });

  test('prefers the tracker company website over web.base.url', () => {
    // get_base_url :45-46 for a record with a company_id field.
    const trackerWithCompany: BaseUrlRecord = {
      model: 'link.tracker',
      company: company2,
    };
    expect(
      computeShortUrlHost({
        currentWebsite: null,
        company: company1,
        tracker: trackerWithCompany,
        webBaseUrl,
      }),
    ).toBe('https://secondarycompany.odoo.com/r/');
  });
});

describe('visitPageStatisticsAction (website_links/models/link_tracker.py:11-17)', () => {
  test('builds the act_url action with the statistics suffix', () => {
    expect(visitPageStatisticsAction('https://example.com/r/abc')).toEqual({
      name: 'Visit Webpage Statistics',
      type: 'ir.actions.act_url',
      url: 'https://example.com/r/abc+',
      target: 'new',
    });
  });
});
