// Pure ports of the certificate addon byte formatting helpers.
// Source: odoo-old/addons/certificate/models/key.py (pinned 67611077d3ee)
//   _get_formatted_value :23-29
//   _int_to_bytes       :32-33

/** Odoo accepts any string here; only 'encodebytes' and 'base64' are special. */
export type Formatting = 'encodebytes' | 'base64' | (string & {});

/** Coerce a Node key export (string PEM or buffer) to bytes. */
export function toByteArray(value: string | Uint8Array): Uint8Array {
  return typeof value === 'string' ? new TextEncoder().encode(value) : value;
}

const BASE64_LINE_LENGTH = 76;

/**
 * Python `base64.encodebytes`: base64 folded at 76 characters, every line
 * newline-terminated (key.py:23-29).
 */
export function encodebytes(data: Uint8Array): Uint8Array {
  const base64 = Buffer.from(data).toString('base64');
  let encoded = '';
  for (let offset = 0; offset < base64.length; offset += BASE64_LINE_LENGTH) {
    encoded += `${base64.slice(offset, offset + BASE64_LINE_LENGTH)}\n`;
  }
  return new TextEncoder().encode(encoded);
}

/**
 * _get_formatted_value (key.py:23-29): 'encodebytes' folds base64 at 76
 * characters, 'base64' is raw base64 and any other value is returned as-is.
 */
export function getFormattedValue(
  data: Uint8Array,
  formatting: Formatting = 'encodebytes',
): Uint8Array {
  if (formatting === 'encodebytes') {
    return encodebytes(data);
  }
  if (formatting === 'base64') {
    return new TextEncoder().encode(Buffer.from(data).toString('base64'));
  }
  return data;
}

/**
 * _int_to_bytes (key.py:32-33): big-endian, minimal length
 * (`value.to_bytes((value.bit_length() + 7) // 8)`), so zero is empty.
 */
export function intToBytes(value: bigint, byteorder: 'big' | 'little' = 'big'): Uint8Array {
  if (value === 0n) {
    return new Uint8Array();
  }
  let hex = value.toString(16);
  if (hex.length % 2 !== 0) {
    hex = `0${hex}`;
  }
  const bigEndian = Uint8Array.from(Buffer.from(hex, 'hex'));
  return byteorder === 'big' ? bigEndian : bigEndian.reverse();
}
