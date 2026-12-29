import { describe, expect, test } from 'bun:test';

import {
  type PartnerTrackingSubtypeInput,
  PARTNER_PUBLISHED_SUBTYPE_XMLID,
  PARTNER_SUBTYPE_RECORDS,
  PARTNER_UNPUBLISHED_SUBTYPE_XMLID,
  partnerTrackingSubtype,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_partner/models/res_partner.py:21-27
// and data/website_partner_data.xml. No addon test covers it; expected values
// are transcribed from the source.

const published: PartnerTrackingSubtypeInput = {
  trackInitValues: ['is_published'],
  isPublished: true,
  publishedSubtypeAvailable: true,
  unpublishedSubtypeAvailable: true,
};

describe('_track_log_get_default_subtype (res_partner.py:21-27)', () => {
  test('a published partner logs the published subtype', () => {
    expect(partnerTrackingSubtype(published)).toEqual({
      kind: 'subtype',
      xmlid: 'website_partner.mt_partner_published',
    });
  });

  test('an unpublished partner logs the unpublished subtype', () => {
    expect(partnerTrackingSubtype({ ...published, isPublished: false })).toEqual({
      kind: 'subtype',
      xmlid: 'website_partner.mt_partner_unpublished',
    });
  });

  test('a missing xmlid falls back to the super() subtype', () => {
    expect(partnerTrackingSubtype({ ...published, publishedSubtypeAvailable: false })).toEqual({
      kind: 'fallback',
    });
    expect(
      partnerTrackingSubtype({
        ...published,
        isPublished: false,
        unpublishedSubtypeAvailable: false,
      }),
    ).toEqual({ kind: 'fallback' });
  });

  test('the other subtype does not replace a missing one', () => {
    expect(
      partnerTrackingSubtype({
        ...published,
        publishedSubtypeAvailable: false,
        unpublishedSubtypeAvailable: true,
      }),
    ).toEqual({ kind: 'fallback' });
  });

  test('a track_init_values without is_published keeps the super() subtype', () => {
    expect(partnerTrackingSubtype({ ...published, trackInitValues: ['name'] })).toEqual({
      kind: 'fallback',
    });
  });

  test('the subtype xmlids are the data records', () => {
    expect(PARTNER_PUBLISHED_SUBTYPE_XMLID).toBe('website_partner.mt_partner_published');
    expect(PARTNER_UNPUBLISHED_SUBTYPE_XMLID).toBe('website_partner.mt_partner_unpublished');
  });
});

describe('mail.message.subtype data (website_partner_data.xml)', () => {
  test('both subtypes are non-default res.partner records', () => {
    expect(PARTNER_SUBTYPE_RECORDS).toEqual([
      {
        xmlid: 'website_partner.mt_partner_published',
        name: 'Partner published',
        resModel: 'res.partner',
        default: false,
        description: 'Partner Published',
      },
      {
        xmlid: 'website_partner.mt_partner_unpublished',
        name: 'Partner unpublished',
        resModel: 'res.partner',
        default: false,
        description: 'Partner Unpublished',
      },
    ]);
  });
});
