// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/website_event_booth_sale_exhibitor/models/event_booth_registration.py:1-21
// The addon extends event.booth.registration (event_booth_sale) to carry
// sponsor fields through booth confirmation.
import { describe, expect, test } from 'bun:test';

import {
  SPONSOR_CONFIRMATION_FIELDS,
  getBoothConfirmationFields,
  sponsorConfirmationValues,
  withSponsorConfirmationValues,
} from '../index';

const BASE_SALE_CONFIRMATION_FIELDS = [
  'sale_order_line_id',
  'partner_id',
  'contact_name',
  'contact_email',
  'contact_phone',
] as const;

describe('_get_fields_for_booth_confirmation (event_booth_registration.py:17-21)', () => {
  test('sponsor confirmation fields are the six exhibitor fields in order', () => {
    expect(SPONSOR_CONFIRMATION_FIELDS).toEqual([
      'sponsor_name',
      'sponsor_email',
      'sponsor_phone',
      'sponsor_subtitle',
      'sponsor_website_description',
      'sponsor_image_512',
    ]);
  });

  test('extends the base sale confirmation fields with the sponsor fields', () => {
    // Odoo: super()._get_fields_for_booth_confirmation() + [sponsor fields]
    expect(getBoothConfirmationFields(BASE_SALE_CONFIRMATION_FIELDS)).toEqual([
      'sale_order_line_id',
      'partner_id',
      'contact_name',
      'contact_email',
      'contact_phone',
      'sponsor_name',
      'sponsor_email',
      'sponsor_phone',
      'sponsor_subtitle',
      'sponsor_website_description',
      'sponsor_image_512',
    ]);
  });

  test('does not mutate the base field list and works with an empty base', () => {
    const base = ['sale_order_line_id'];
    const extended = getBoothConfirmationFields(base);
    expect(base).toEqual(['sale_order_line_id']);
    expect(extended).not.toBe(base);
    expect(getBoothConfirmationFields([])).toEqual([...SPONSOR_CONFIRMATION_FIELDS]);
  });
});

describe('sponsor confirmation values (event_booth_registration.py:10-21)', () => {
  test('copies each sponsor field as-is (non-relational fields)', () => {
    expect(
      sponsorConfirmationValues({
        sponsorName: 'Odoo',
        sponsorEmail: 'sponsor@example.com',
        sponsorPhone: '+32 2 290 34 90',
        sponsorSubtitle: 'Open Source ERP',
        sponsorWebsiteDescription: '<p>Leading open source ERP.</p>',
        sponsorImage512: 'base64logo==',
      }),
    ).toEqual({
      sponsor_name: 'Odoo',
      sponsor_email: 'sponsor@example.com',
      sponsor_phone: '+32 2 290 34 90',
      sponsor_subtitle: 'Open Source ERP',
      sponsor_website_description: '<p>Leading open source ERP.</p>',
      sponsor_image_512: 'base64logo==',
    });
  });

  test('preserves null sponsor fields', () => {
    expect(
      sponsorConfirmationValues({
        sponsorName: null,
        sponsorEmail: null,
        sponsorPhone: null,
        sponsorSubtitle: null,
        sponsorWebsiteDescription: null,
        sponsorImage512: null,
      }),
    ).toEqual({
      sponsor_name: null,
      sponsor_email: null,
      sponsor_phone: null,
      sponsor_subtitle: null,
      sponsor_website_description: null,
      sponsor_image_512: null,
    });
  });
});

describe('withSponsorConfirmationValues (action_confirm field copy)', () => {
  test('merges base sale confirmation values with sponsor values', () => {
    const baseValues = {
      sale_order_line_id: 11n,
      partner_id: 7n,
      contact_name: 'Azure Interior',
      contact_email: 'azure@example.com',
      contact_phone: null,
    };
    const merged = withSponsorConfirmationValues(baseValues, {
      sponsorName: 'Odoo',
      sponsorEmail: 'sponsor@example.com',
      sponsorPhone: '+32 2 290 34 90',
      sponsorSubtitle: 'Open Source ERP',
      sponsorWebsiteDescription: '<p>Leading open source ERP.</p>',
      sponsorImage512: 'base64logo==',
    });

    expect(merged).toEqual({
      sale_order_line_id: 11n,
      partner_id: 7n,
      contact_name: 'Azure Interior',
      contact_email: 'azure@example.com',
      contact_phone: null,
      sponsor_name: 'Odoo',
      sponsor_email: 'sponsor@example.com',
      sponsor_phone: '+32 2 290 34 90',
      sponsor_subtitle: 'Open Source ERP',
      sponsor_website_description: '<p>Leading open source ERP.</p>',
      sponsor_image_512: 'base64logo==',
    });
  });

  test('keeps base values intact and does not mutate them', () => {
    const baseValues = { sale_order_line_id: 1n, partner_id: null };
    const merged = withSponsorConfirmationValues(baseValues, {
      sponsorName: 'X',
      sponsorEmail: null,
      sponsorPhone: null,
      sponsorSubtitle: null,
      sponsorWebsiteDescription: null,
      sponsorImage512: null,
    });
    expect(baseValues).toEqual({ sale_order_line_id: 1n, partner_id: null });
    expect(merged.sale_order_line_id).toBe(1n);
    expect(merged.sponsor_name).toBe('X');
  });
});
