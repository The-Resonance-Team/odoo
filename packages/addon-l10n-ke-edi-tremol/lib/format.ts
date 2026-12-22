import { encodeCp1251 } from './cp1251';

/** A value `_l10n_ke_fmt` may receive; falsy values format as the empty string. */
export type KeFmtValue = string | number | null | undefined;

/**
 * Removes every character outside `[A-Za-z0-9 ]`, the substitution Odoo
 * applies before encoding (account_move.py:63, 152).
 */
export function stripKeChars(value: string): string {
  return value.replace(/[^A-Za-z0-9 ]+/g, '');
}

/**
 * Odoo `_l10n_ke_fmt` (l10n_ke_edi_tremol/models/account_move.py:53-63).
 *
 * A falsy value becomes the empty string, non-alphanumeric characters are
 * removed, the result is encoded as cp1251, left-justified with spaces when
 * `ljust` is true, then truncated to `length` bytes. Length is counted in
 * bytes, exactly like the Python byte string.
 */
export function l10nKeFmt(value: KeFmtValue, length: number, ljust = true): Uint8Array {
  const text = value ? String(value) : '';
  const encoded = encodeCp1251(stripKeChars(text));
  const paddedLength = ljust ? Math.max(length, encoded.length) : encoded.length;
  const out = new Uint8Array(paddedLength);
  out.set(encoded);
  out.fill(0x20, encoded.length);
  return out.slice(0, length);
}
