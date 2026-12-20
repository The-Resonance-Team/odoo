import { describe, expect, test } from 'bun:test';

import { buildGoogleMapPageValues } from '../index';

// Odoo 20 source: odoo-old/addons/website_google_map/controllers/main.py:68-73
// and views/google_map_templates.xml:12-20. The addon has no tests at the pin.

const partnerData = {
  counter: 1,
  partners: [
    {
      id: 3,
      name: 'ACME <Corp>',
      address: '1 Main St',
      latitude: '50.85' as const,
      longitude: false as const,
    },
  ],
};

describe('buildGoogleMapPageValues', () => {
  test('assembles the template values', () => {
    const values = buildGoogleMapPageValues({
      partnerUrl: '/customers/',
      partnerData,
      googleMapsApiKey: 'KEY',
    });
    expect(values.partnerUrl).toBe('/customers/');
    expect(values.googleMapsApiKey).toBe('KEY');
    expect(values.partnerData).toBe(
      '{"counter":1,"partners":[{"id":3,"name":"ACME \\u003cCorp\\u003e","address":"1 Main St","latitude":"50.85","longitude":false}]}',
    );
  });

  test('an absent API key is False so the template loads the keyless script', () => {
    // google_map_templates.xml:17-20: t-if google_maps_api_key, t-else.
    const values = buildGoogleMapPageValues({ partnerData, googleMapsApiKey: '' });
    expect(values.googleMapsApiKey).toBe(false);
    expect(values.partnerUrl).toBe('/partners/');
  });
});
