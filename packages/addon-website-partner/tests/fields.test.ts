import { describe, expect, test } from 'bun:test';

import {
  IS_PUBLISHED_FIELD,
  PARTNERS_PATH,
  PARTNER_MODEL_INHERITS,
  PARTNER_WEBSITE_FIELDS,
  partnerPath,
  partnerWebsiteUrl,
  RES_PARTNER_MODEL,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_partner/models/res_partner.py
//   _inherit :9, website_description :11, website_short_description :12,
//   is_published :13, _compute_website_url :15-19.
// The addon has no tests/ directory; expected values are transcribed from the
// source. See docs/diff/website_partner.md.

describe('res.partner fields (res_partner.py:11-13)', () => {
  test('the three fields keep their explicit attributes', () => {
    expect(PARTNER_WEBSITE_FIELDS).toEqual([
      {
        name: 'website_description',
        type: 'html',
        string: 'Website Partner Full Description',
        translate: 'html',
        stripStyle: true,
        sanitizeOverridable: true,
        prefetch: false,
      },
      {
        name: 'website_short_description',
        type: 'text',
        string: 'Website Partner Short Description',
        translate: true,
      },
      {
        name: 'is_published',
        type: 'boolean',
        tracking: true,
      },
    ]);
  });

  test('is_published is the only tracked field', () => {
    expect(IS_PUBLISHED_FIELD).toBe('is_published');
    expect(
      PARTNER_WEBSITE_FIELDS.filter((field) => field.tracking).map((field) => field.name),
    ).toEqual(['is_published']);
  });

  test('the model extends the website mixins', () => {
    expect(RES_PARTNER_MODEL).toBe('res.partner');
    expect(PARTNER_MODEL_INHERITS).toEqual([
      'res.partner',
      'website.seo.metadata',
      'website.structured_data.mixin',
    ]);
  });
});

describe('_compute_website_url (res_partner.py:15-19)', () => {
  test('a partner with an id gets its partner page path', () => {
    expect(partnerWebsiteUrl(42, 'jack-o-neill')).toBe('/partners/jack-o-neill');
  });

  test('a new record keeps the inherited value', () => {
    expect(partnerWebsiteUrl(false, 'x')).toBeNull();
    expect(partnerWebsiteUrl(0, 'x')).toBeNull();
    expect(partnerWebsiteUrl(null, 'x')).toBeNull();
    expect(partnerWebsiteUrl(undefined, 'x')).toBeNull();
  });

  test('the path is the source format', () => {
    expect(PARTNERS_PATH).toBe('/partners');
    expect(partnerPath('a-b')).toBe('/partners/a-b');
  });
});
