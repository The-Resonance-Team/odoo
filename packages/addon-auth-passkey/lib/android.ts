// Android app-link values of Odoo 20 auth_passkey.
// Source: addons/auth_passkey/mobile_utils.py:5-36 (pinned 67611077d3ee).

import { bytesToBase64url, hexToBytes } from './encoding';

/** One Android app and the SHA-256 certificate fingerprints it signs with (mobile_utils.py:5-10). */
export interface AppCertificateFingerprints {
  readonly packageName: string;
  readonly fingerprints: readonly string[];
}

/** _get_app_sha256_cert_fingerprints (mobile_utils.py:5-10). */
export const APP_SHA256_CERT_FINGERPRINTS: readonly AppCertificateFingerprints[] = [
  {
    packageName: 'com.odoo.mobile',
    fingerprints: [
      'D6:73:20:02:CA:2D:01:C9:FD:FC:94:73:5A:D0:73:CF:2C:36:10:29:1F:4B:F7:5D:91:C2:1D:37:B2:18:E8:91',
    ],
  },
];

/**
 * _get_apk_key_hash (mobile_utils.py:13-14): drop the fingerprint colons,
 * hex-decode, URL-safe Base64 encode and strip the padding.
 */
export function apkKeyHash(sha256Fingerprint: string): string {
  return bytesToBase64url(hexToBytes(sha256Fingerprint.replaceAll(':', '')));
}

/** _VALID_APK_KEY_HASHES (mobile_utils.py:17-21): the allowed Android origins. */
export const VALID_APK_KEY_HASHES: readonly string[] = APP_SHA256_CERT_FINGERPRINTS.flatMap((app) =>
  app.fingerprints.map((fingerprint) => `android:apk-key-hash:${apkKeyHash(fingerprint)}`),
);

/** One entry of the /.well-known/assetlinks.json document. */
export interface AndroidAssetLink {
  readonly relation: readonly string[];
  readonly target: {
    readonly namespace: 'android_app';
    readonly package_name: string;
    readonly sha256_cert_fingerprints: readonly string[];
  };
}

/** _WEB_WELL_KNOW_ANDROID (mobile_utils.py:24-36). */
export const WEB_WELL_KNOWN_ANDROID: readonly AndroidAssetLink[] = APP_SHA256_CERT_FINGERPRINTS.map(
  (app) => ({
    relation: [
      'delegate_permission/common.handle_all_urls',
      'delegate_permission/common.get_login_creds',
    ],
    target: {
      namespace: 'android_app',
      package_name: app.packageName,
      sha256_cert_fingerprints: app.fingerprints,
    },
  }),
);
