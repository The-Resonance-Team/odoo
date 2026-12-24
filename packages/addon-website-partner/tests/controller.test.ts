import { describe, expect, test } from 'bun:test';

import {
  decidePartnerDetail,
  type PartnerDetailInput,
  PARTNER_PAGE_TEMPLATE,
  partnerDetailValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_partner/controllers/main.py
//   _get_partners_detail_values :9-16, partners_detail :19-32.
// No addon test covers it; expected values are transcribed from the source.

const viewable: PartnerDetailInput = {
  currentSlug: 'jack',
  partnerId: 7,
  partnerExists: true,
  websitePublished: true,
  isWebsiteRestrictedEditor: false,
  partnerSlug: 'jack',
};

describe('_get_partners_detail_values (main.py:9-16)', () => {
  test('the partner is the main object and the page partner', () => {
    const partner = { id: 7, displayName: 'Jack' };
    const values = partnerDetailValues(partner, '{"@graph":[]}');
    expect(values).toEqual({
      main_object: partner,
      partner,
      edit_page: false,
      structured_data: '{"@graph":[]}',
    });
    expect(values.main_object).toBe(partner);
    expect(values.partner).toBe(partner);
  });

  test('no structured data is False, as _render_jsonld returns it', () => {
    expect(partnerDetailValues({ id: 7 }, false).structured_data).toBe(false);
  });
});

describe('partners_detail (main.py:19-32)', () => {
  test('a published partner with the canonical slug renders the page', () => {
    expect(decidePartnerDetail(viewable)).toEqual({
      kind: 'render',
      template: 'website_partner.partner_page',
      partnerId: 7,
    });
    expect(PARTNER_PAGE_TEMPLATE).toBe('website_partner.partner_page');
  });

  test('an outdated slug redirects to the canonical one', () => {
    expect(decidePartnerDetail({ ...viewable, currentSlug: 'old-jack' })).toEqual({
      kind: 'redirect',
      path: '/partners/jack',
    });
  });

  test('an unresolved URL segment is a 404', () => {
    expect(decidePartnerDetail({ ...viewable, partnerId: null })).toEqual({
      kind: 'not-found',
    });
  });

  test('a missing partner is a 404', () => {
    expect(decidePartnerDetail({ ...viewable, partnerExists: false })).toEqual({
      kind: 'not-found',
    });
  });

  test('an unpublished partner is a 404 for the public user', () => {
    expect(decidePartnerDetail({ ...viewable, websitePublished: false })).toEqual({
      kind: 'not-found',
    });
  });

  test('a restricted website editor sees an unpublished partner', () => {
    expect(
      decidePartnerDetail({
        ...viewable,
        websitePublished: false,
        isWebsiteRestrictedEditor: true,
      }),
    ).toEqual({
      kind: 'render',
      template: 'website_partner.partner_page',
      partnerId: 7,
    });
  });

  test('the editor still redirects an outdated slug', () => {
    expect(
      decidePartnerDetail({
        ...viewable,
        websitePublished: false,
        isWebsiteRestrictedEditor: true,
        currentSlug: 'old-jack',
      }),
    ).toEqual({ kind: 'redirect', path: '/partners/jack' });
  });
});
