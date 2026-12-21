// Python's lenient standard base64 codec, as used by mail_plugin for auth
// codes (controllers/authenticate.py:98-99) and attachment contents
// (controllers/mail_plugin.py:159-163). Python discards characters outside
// the alphabet (validate=False), rejects a data length one more than a
// multiple of four and requires enough trailing '=' to complete the last
// group; extra padding is ignored.

const FILTERED_PATTERN = /^([A-Za-z0-9+/]*)(=*)$/;

/** `base64.b64decode(value)`; null where Python raises binascii.Error. */
export function b64decodeOrNull(value: string): Buffer | null {
  const filtered = value.replace(/[^A-Za-z0-9+/=]/g, '');
  const match = FILTERED_PATTERN.exec(filtered);
  if (!match) {
    return null;
  }
  const data = match[1] as string;
  const padding = (match[2] as string).length;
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
  return Buffer.from(data, 'base64');
}

/** `base64.b64encode(value).decode()`: standard alphabet with '=' padding. */
export function b64encode(value: Uint8Array): string {
  return Buffer.from(value).toString('base64');
}
