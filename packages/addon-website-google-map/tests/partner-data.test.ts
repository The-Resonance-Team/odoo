import { describe, expect, test } from 'bun:test';

import {
  buildPartnerMapData,
  formatPartnerMapEntry,
  partnerAddressFromDisplayName,
  selectPartnerUrl,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_google_map/controllers/main.py
//   partner_data :51-54, per-partner values :55-62, partner_url :63-66.
// The addon has no tests at the pin; expected values are transcribed from the
// controller.

describe('partnerAddressFromDisplayName', () => {
  test('drops the name line and keeps the address lines', () => {
    // main.py:59: '\n'.join(display_name.split('\n')[1:]) under show_address.
    expect(partnerAddressFromDisplayName('ACME Corp\n1 Main St\nSpringfield, IL 62701')).toBe(
      '1 Main St\nSpringfield, IL 62701',
    );
  });

  test('a display name without newline has no address', () => {
    expect(partnerAddressFromDisplayName('ACME Corp')).toBe('');
  });

  test('keeps empty address lines except a trailing one', () => {
    // Python split keeps the interior empty line; join restores it.
    expect(partnerAddressFromDisplayName('ACME\nStreet\n\nCity')).toBe('Street\n\nCity');
    expect(partnerAddressFromDisplayName('ACME\nStreet\n')).toBe('Street\n');
  });
});

describe('formatPartnerMapEntry', () => {
  test('copies the id, the name and the address', () => {
    // main.py:56-59.
    expect(
      formatPartnerMapEntry({
        id: 7,
        name: 'ACME Corp',
        displayName: 'ACME Corp\n1 Main St',
      }),
    ).toEqual({
      id: 7,
      name: 'ACME Corp',
      address: '1 Main St',
      latitude: false,
      longitude: false,
    });
  });

  test('a missing name is False like the ORM field', () => {
    expect(formatPartnerMapEntry({ id: 7, name: null, displayName: 'x' }).name).toBe(false);
  });

  test('coordinates become Python float strings', () => {
    // main.py:60-61: str(partner_latitude) when truthy.
    const entry = formatPartnerMapEntry({
      id: 7,
      displayName: 'x',
      partnerLatitude: 50.85,
      partnerLongitude: -4,
    });
    expect(entry.latitude).toBe('50.85');
    expect(entry.longitude).toBe('-4.0');
  });

  test('Python float notation thresholds', () => {
    // str(float) keeps fixed notation down to 1e-4 and pads the exponent.
    const format = (partnerLatitude: number) =>
      formatPartnerMapEntry({ id: 1, displayName: 'x', partnerLatitude }).latitude;
    expect(format(0.0001)).toBe('0.0001');
    expect(format(0.00001)).toBe('1e-05');
    expect(format(1234567890123456)).toBe('1234567890123456.0');
    expect(format(1e16)).toBe('1e+16');
  });

  test('a zero coordinate is False so the client geocodes it', () => {
    // main.py:60: if partner.partner_latitude; 0.0 is falsy.
    const entry = formatPartnerMapEntry({
      id: 7,
      displayName: 'x',
      partnerLatitude: 0,
      partnerLongitude: 0,
    });
    expect(entry.latitude).toBe(false);
    expect(entry.longitude).toBe(false);
  });
});

describe('buildPartnerMapData', () => {
  test('counter is the number of partners searched', () => {
    // main.py:51-54: len(partners) after the SQL limit.
    const data = buildPartnerMapData([
      { id: 1, name: 'A', displayName: 'A\nStreet' },
      { id: 2, name: 'B', displayName: 'B' },
    ]);
    expect(data.counter).toBe(2);
    expect(data.partners).toHaveLength(2);
    expect(data.partners[0]).toEqual({
      id: 1,
      name: 'A',
      address: 'Street',
      latitude: false,
      longitude: false,
    });
  });

  test('no partner gives an empty map', () => {
    expect(buildPartnerMapData([])).toEqual({ counter: 0, partners: [] });
  });
});

describe('selectPartnerUrl', () => {
  test('any partner_url containing customers selects the customer route', () => {
    // main.py:63-66: 'customers' in post.get('partner_url', '').
    expect(selectPartnerUrl('/customers/')).toBe('/customers/');
    expect(selectPartnerUrl('https://example.com/customers/42')).toBe('/customers/');
  });

  test('everything else selects the partner route', () => {
    expect(selectPartnerUrl(undefined)).toBe('/partners/');
    expect(selectPartnerUrl('')).toBe('/partners/');
    expect(selectPartnerUrl('/partners/')).toBe('/partners/');
  });
});
