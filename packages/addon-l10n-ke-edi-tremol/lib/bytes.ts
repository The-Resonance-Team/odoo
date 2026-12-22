// Byte-string helpers for the fiscal-device protocol.
//
// Odoo builds every device message by joining Python byte strings with
// b';' and concatenating command bytes
// (l10n_ke_edi_tremol/models/account_move.py:139-155, 223-241).

/** Concatenates byte strings, in order. */
export function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  let length = 0;
  for (const part of parts) length += part.length;
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** `separator.join(parts)` for byte strings, e.g. `b';'.join(...)`. */
export function joinBytes(parts: readonly Uint8Array[], separator: number): Uint8Array {
  const joined: Uint8Array[] = [];
  parts.forEach((part, index) => {
    if (index > 0) joined.push(Uint8Array.of(separator));
    joined.push(part);
  });
  return concatBytes(joined);
}
