import { describe, expect, test } from 'bun:test';

import { VALID_APK_KEY_HASHES, allowedOrigins, hostFromBaseUrl, originFromBaseUrl } from '../index';

// Odoo 20 source: models/auth_passkey_key.py:68-73 with werkzeug url_parse.
describe('origins (auth_passkey_key.py:68-73)', () => {
  test('the origin keeps scheme and authority and drops the path', () => {
    expect(originFromBaseUrl('http://localhost:8069')).toBe('http://localhost:8069');
    expect(originFromBaseUrl('http://localhost:8069/')).toBe('http://localhost:8069');
    expect(originFromBaseUrl('http://localhost:8069/web/login')).toBe('http://localhost:8069');
    expect(originFromBaseUrl('https://example.com:8443/odoo')).toBe('https://example.com:8443');
  });

  test('query and fragment survive path removal, as urlunsplit does', () => {
    expect(originFromBaseUrl('http://localhost:8069/web?debug=1#x')).toBe(
      'http://localhost:8069?debug=1#x',
    );
  });

  test('the host drops user info and port', () => {
    expect(hostFromBaseUrl('http://localhost:8069')).toBe('localhost');
    expect(hostFromBaseUrl('https://user:pass@example.com:8443/x')).toBe('example.com');
    expect(hostFromBaseUrl('http://[::1]:8069/x')).toBe('[::1]');
  });

  test('allowed origins are base, APK hashes, then configured origins', () => {
    expect(
      allowedOrigins('http://localhost:8069/web', 'https://a.example;https://b.example;'),
    ).toEqual([
      'http://localhost:8069',
      ...VALID_APK_KEY_HASHES,
      'https://a.example',
      'https://b.example',
    ]);
  });

  test('empty configured values are filtered and the parameter may be empty', () => {
    expect(allowedOrigins('http://localhost:8069', '')).toEqual([
      'http://localhost:8069',
      ...VALID_APK_KEY_HASHES,
    ]);
    expect(allowedOrigins('http://localhost:8069', ';;https://a.example;;', ['apk'])).toEqual([
      'http://localhost:8069',
      'apk',
      'https://a.example',
    ]);
  });
});
