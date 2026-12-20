import { GtError } from './errors';

/**
 * Guatemalan CUI pattern: 9 check-validated characters (8 digits plus a
 * check digit 0-9 or K) and 0 to 4 administrative digits.
 *
 * Mirrors GT_CUI_RE, l10n_gt/tools/partner_identifiers.py:11.
 */
export const GT_CUI_RE = /^\d{8}[\dK]\d{0,4}$/;

/** Check characters indexed by the weighted sum modulo 11 (:20). */
const CHECK_CHARACTERS = '0123456789K';

/**
 * Strips whitespace and hyphens, exactly like `re.sub(r'[\s-]', '', value)`
 * in gt_cui_validate (l10n_gt/tools/partner_identifiers.py:16). JavaScript's
 * `\s` and Python's `\s` agree on the common Unicode whitespace; exotic
 * code points are not vector-tested.
 */
function normalizeGtCui(value: string): string {
  return value.replace(/[\s-]/gu, '');
}

/**
 * Normalizes and validates a Guatemalan CUI (Código Único de
 * Identificación), returning the normalized value.
 *
 * Ported from gt_cui_validate, l10n_gt/tools/partner_identifiers.py:14-22:
 * - normalize whitespace/hyphens away (:16);
 * - require a full GT_CUI_RE match (:17-18), else the stdnum InvalidFormat
 *   becomes `GtError('invalid_format')`;
 * - weight the first 8 digits by 2..9 and compare the 9th character with
 *   `'0123456789K'[sum % 11]` (:19-21), else the stdnum InvalidChecksum
 *   becomes `GtError('invalid_checksum')`.
 *
 * The stdnum exception classes themselves are not ported: only their
 * distinction, as the error code.
 */
export function validateGtCui(value: string): string {
  const normalized = normalizeGtCui(value);
  if (!GT_CUI_RE.test(normalized)) {
    throw new GtError('invalid_format', `invalid_format: ${value}`);
  }
  let sum = 0;
  for (let i = 0; i < 8; i += 1) {
    sum += Number(normalized[i]) * (i + 2);
  }
  if (normalized[8] !== CHECK_CHARACTERS[sum % 11]) {
    throw new GtError('invalid_checksum', `invalid_checksum: ${value}`);
  }
  return normalized;
}

/** Non-throwing form of validateGtCui: true when the value is a valid CUI. */
export function isValidGtCui(value: string): boolean {
  try {
    validateGtCui(value);
    return true;
  } catch {
    return false;
  }
}
