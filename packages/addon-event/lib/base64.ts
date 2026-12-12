// Python's lenient urlsafe base64 codec, as used by the event Google Maps
// static API helpers.
// Source: odoo-old/addons/event/models/res_partner.py (pinned
// 67611077d3ee):77-81 and res_config_settings.py:58-64. Python's decoder
// discards characters outside the alphabet (validate=False), rejects a data
// length one more than a multiple of four and requires enough trailing '=' to
// complete the last group; extra padding is ignored.

const FILTERED_PATTERN = /^([A-Za-z0-9_-]*)(=*)$/;

/** `base64.urlsafe_b64decode(value)`; null where Python raises binascii.Error. */
export function urlsafeB64Decode(value: string): Buffer | null {
  const filtered = value.replace(/[^A-Za-z0-9_\-=]/g, '');
  const match = FILTERED_PATTERN.exec(filtered);
  if (!match) {
    return null;
  }
  const data = match[1];
  const padding = match[2].length;
  const remainder = data.length % 4;
  if (remainder === 1) {
    return null;
  }
  if (remainder === 2 && padding < 2) {
    return null;
  }
  if (remainder === 3 && padding < 1) {
    return null;
  }
  return Buffer.from(data, 'base64url');
}

/** `base64.urlsafe_b64encode(value)`: base64url with '=' padding. */
export function urlsafeB64Encode(value: Buffer): string {
  const encoded = value.toString('base64url');
  return encoded + '='.repeat((4 - (encoded.length % 4)) % 4);
}
