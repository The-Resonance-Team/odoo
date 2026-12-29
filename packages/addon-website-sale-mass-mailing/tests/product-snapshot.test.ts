import { describe, expect, test } from 'bun:test';

import {
  BASE_PRODUCT_SNAPSHOT_SNIPPET_FIELDS,
  PRODUCT_SNAPSHOT_SNIPPET_INFO_FIELDS,
  productSnapshotHref,
  withWebsiteAbsoluteUrlField,
} from '../index';

// Odoo source: odoo-old/addons/website_sale_mass_mailing/static/src/builder/options/
//   product_snapshot_snippet_info.js:1-3
//   product_snapshot_fragments.xml:1-22
// Base fields come from mass_mailing_sale/static/src/builder/options/
//   product_snapshot_snippet_info.js:6.

describe('withWebsiteAbsoluteUrlField (snippet_info.js:3)', () => {
  test('appends website_absolute_url to the inherited field list', () => {
    expect(withWebsiteAbsoluteUrlField(BASE_PRODUCT_SNAPSHOT_SNIPPET_FIELDS)).toEqual([
      'id',
      'display_name',
      'name',
      'description_sale',
      'list_price',
      'currency_id',
      'website_absolute_url',
    ]);
  });

  test('does not mutate the input array and mirrors push without deduplication', () => {
    const fields = ['id', 'website_absolute_url'];
    expect(withWebsiteAbsoluteUrlField(fields)).toEqual([
      'id',
      'website_absolute_url',
      'website_absolute_url',
    ]);
    expect(fields).toEqual(['id', 'website_absolute_url']);
  });

  test('the composed Odoo 20 field list', () => {
    expect(PRODUCT_SNAPSHOT_SNIPPET_INFO_FIELDS).toEqual([
      ...BASE_PRODUCT_SNAPSHOT_SNIPPET_FIELDS,
      'website_absolute_url',
    ]);
  });
});

describe('productSnapshotHref (fragments.xml:5, :12, :19)', () => {
  test('uses the record website_absolute_url', () => {
    expect(productSnapshotHref({ website_absolute_url: '/shop/product/a' })).toBe(
      '/shop/product/a',
    );
  });

  test('falls back to # when the url is empty or absent', () => {
    expect(productSnapshotHref({ website_absolute_url: '' })).toBe('#');
    expect(productSnapshotHref({ website_absolute_url: null })).toBe('#');
    expect(productSnapshotHref({})).toBe('#');
  });
});
