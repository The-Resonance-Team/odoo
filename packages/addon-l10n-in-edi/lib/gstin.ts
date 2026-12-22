// Pure port of the Indian GSTIN check the e-invoice validation uses.
// Sources: odoo-old/odoo/addons/base/models/res_partner.py:2089-2102
// (check_vat_in) and odoo-old/addons/l10n_in/models/res_partner.py:14-15,
// 240-248 (Odoo 20 @ 67611077d3ee).

/** EDI test GSTINs that l10n_in always accepts (res_partner.py:14-15). */
export const TEST_GST_NUMBER = '36AABCT1332L011';
export const TEST_GST_NUMBER_BVM = '29AAGCB1286Q000';

/**
 * The six GSTIN formats of base `check_vat_in` (res_partner.py:2095-2101):
 * normal/composite/casual, UN/ON body, revised NRI, NRI, TDS and TCS.
 * Python's `re.match` anchors only the start, but every pattern is exactly
 * 15 characters and the check requires a 15-character value, so a full match
 * is equivalent.
 */
const GSTIN_PATTERNS: readonly RegExp[] = [
  /^(?:[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[Z1-9A-J]{1}[0-9A-Z]{1})$/,
  /^(?:[0-9]{4}[A-Z]{3}[0-9]{5}[UO]{1}[N][A-Z0-9]{1})$/,
  /^(?:[0-9]{4}[A-Z]{3}[0-9]{5}[A-Z]{3})$/,
  /^(?:[0-9]{4}[A-Z]{3}[0-9]{5}[N][R][0-9A-Z]{1})$/,
  /^(?:[0-9]{2}[A-Z]{4}[A-Z0-9]{1}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[DK]{1}[0-9A-Z]{1})$/,
  /^(?:[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[C]{1}[0-9A-Z]{1})$/,
];

/**
 * `res.partner.check_vat_in` for India (base res_partner.py:2089-2102 with
 * the l10n_in override at res_partner.py:240-248): the two EDI test numbers
 * are always valid; otherwise the value must be a 15-character GSTIN in one
 * of the six formats.
 */
export function isValidGstin(vat: string | null | undefined): boolean {
  if (vat === TEST_GST_NUMBER || vat === TEST_GST_NUMBER_BVM) return true;
  if (!vat || vat.length !== 15) return false;
  return GSTIN_PATTERNS.some((pattern) => pattern.test(vat));
}
