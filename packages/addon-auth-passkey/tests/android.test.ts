import { describe, expect, test } from 'bun:test';

import {
  APP_SHA256_CERT_FINGERPRINTS,
  VALID_APK_KEY_HASHES,
  WEB_WELL_KNOWN_ANDROID,
  apkKeyHash,
} from '../index';
import { ANDROID_ORIGIN } from './fixtures';

// Odoo 20 source: addons/auth_passkey/mobile_utils.py.
const FINGERPRINT =
  'D6:73:20:02:CA:2D:01:C9:FD:FC:94:73:5A:D0:73:CF:2C:36:10:29:1F:4B:F7:5D:91:C2:1D:37:B2:18:E8:91';
const KEY_HASH = '1nMgAsotAcn9_JRzWtBzzyw2ECkfS_ddkcIdN7IY6JE';

describe('mobile_utils.py', () => {
  test('the app fingerprints are the Odoo mobile certificate (5-10)', () => {
    expect(APP_SHA256_CERT_FINGERPRINTS).toEqual([
      { packageName: 'com.odoo.mobile', fingerprints: [FINGERPRINT] },
    ]);
  });

  test('_get_apk_key_hash strips colons, decodes hex and Base64URL-encodes (13-14)', () => {
    expect(apkKeyHash(FINGERPRINT)).toBe(KEY_HASH);
  });

  test('_VALID_APK_KEY_HASHES prefixes the Android origin (17-21)', () => {
    expect(VALID_APK_KEY_HASHES).toEqual([`android:apk-key-hash:${KEY_HASH}`]);
    // The Android passkey fixture's clientDataJSON uses this exact origin.
    expect(ANDROID_ORIGIN).toBe(VALID_APK_KEY_HASHES[0] as string);
  });

  test('_WEB_WELL_KNOW_ANDROID has both delegation relations (24-36)', () => {
    expect(WEB_WELL_KNOWN_ANDROID).toEqual([
      {
        relation: [
          'delegate_permission/common.handle_all_urls',
          'delegate_permission/common.get_login_creds',
        ],
        target: {
          namespace: 'android_app',
          package_name: 'com.odoo.mobile',
          sha256_cert_fingerprints: [FINGERPRINT],
        },
      },
    ]);
  });
});
