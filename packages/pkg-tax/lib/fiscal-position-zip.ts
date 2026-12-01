// Zip range of a fiscal position: `_convert_zip_values` and the `_check_zip` constraint of
// account/models/partner.py:119-124 and :194-201. Strings compare by code point, as in Python.
import { pyCompare, pyIsDigit, pyLen, pyRjustZero } from './py-string';

/**
 * `_convert_zip_values`: when both ends are non-empty, an all-digit end (Python `isdigit`) is left-padded
 * with `'0'` to the longer length in code points. Other values, and an empty end, are unchanged.
 * The caller applies it as `create` does (both raw values truthy) or `write` does (either truthy).
 */
export function convertZipValues(zipFrom = '', zipTo = ''): [string, string] {
  if (zipFrom === '' || zipTo === '') return [zipFrom, zipTo];
  const width = Math.max(pyLen(zipFrom), pyLen(zipTo));
  return [
    pyIsDigit(zipFrom) ? pyRjustZero(zipFrom, width) : zipFrom,
    pyIsDigit(zipTo) ? pyRjustZero(zipTo, width) : zipTo,
  ];
}

/** `_check_zip`: both ends set (or both empty), and the start not above the end by code point. */
export function isValidZipRange(
  zipFrom: string | null | undefined,
  zipTo: string | null | undefined,
): boolean {
  const from = zipFrom ?? '';
  const to = zipTo ?? '';
  if ((from !== '') !== (to !== '')) return false;
  return pyCompare(from, to) <= 0;
}

/**
 * The zip validator of `_get_fpos_validation_functions`: no range (either end empty) always passes;
 * otherwise the partner needs a non-empty zip with `zipFrom <= zip <= zipTo` by code point, raw (no
 * padding, trimming or case folding).
 */
export function zipInRange(
  zipFrom: string | null | undefined,
  zipTo: string | null | undefined,
  zip: string | null | undefined,
): boolean {
  if (!zipFrom || !zipTo) return true;
  return !!zip && pyCompare(zipFrom, zip) <= 0 && pyCompare(zip, zipTo) <= 0;
}
