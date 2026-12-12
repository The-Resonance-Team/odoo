import { describe, expect, test } from 'bun:test';

import { computeStaticMapUrl, googleMapSignedImg } from '../index';

// Odoo 20 source: odoo-old/addons/event/models/res_partner.py (pinned
// 67611077d3ee)
//   _compute_static_map_url :27-30
//   _google_map_signed_img  :63-87
// No Odoo test covers the signed map image.

const location = {
  street: 'Rue de la Loi 16',
  city: 'Bruxelles',
  zip: '1000',
  countryDisplayName: 'Belgium',
};

describe('googleMapSignedImg and computeStaticMapUrl (res_partner.py:27-87)', () => {
  test('a signed URL with the exact Google Maps signature', () => {
    // Expected value computed with the Odoo algorithm in Python:
    //   urlsafe_b64decode(secret + "===="), hmac-sha1 over the unsigned path,
    //   urlsafe_b64encode, urlencode with quote_plus.
    expect(
      googleMapSignedImg({
        ...location,
        apiKey: 'test-key',
        apiSecret: 'dGVzdC1zZWNyZXQ=',
        zoom: 13,
        width: 598,
        height: 200,
      }),
    ).toBe(
      'https://maps.googleapis.com/maps/api/staticmap?center=Rue+de+la+Loi+16%2C+Bruxelles+1000%2C+Belgium&markers=size%3Amid%7CRue+de+la+Loi+16%2C+Bruxelles+1000%2C+Belgium&size=598x200&zoom=13&sensor=false&key=test-key&signature=DN6_Wyuj7FcSD1Ud2vbjJvLWolI%3D',
    );
  });

  test('the static map compute uses zoom 13 and 598 by 200', () => {
    expect(
      computeStaticMapUrl({ ...location, apiKey: 'test-key', apiSecret: 'dGVzdC1zZWNyZXQ=' }),
    ).toBe(
      googleMapSignedImg({
        ...location,
        apiKey: 'test-key',
        apiSecret: 'dGVzdC1zZWNyZXQ=',
        zoom: 13,
        width: 598,
        height: 200,
      }),
    );
    expect(computeStaticMapUrl({ ...location, apiKey: null, apiSecret: null })).toBeNull();
  });

  test('a missing key, secret or invalid base64 secret gives no URL', () => {
    expect(googleMapSignedImg({ ...location, apiKey: null, apiSecret: 'dGVzdA==' })).toBeNull();
    expect(googleMapSignedImg({ ...location, apiKey: 'test-key', apiSecret: null })).toBeNull();
    // Odoo appends '====' before decoding, so only a data length one more
    // than a multiple of four is invalid ('abc====' decodes).
    expect(googleMapSignedImg({ ...location, apiKey: 'test-key', apiSecret: 'a' })).toBeNull();
  });
});
