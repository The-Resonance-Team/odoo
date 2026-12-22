/**
 * Greek VAT (ΑΦΜ) helpers, as used by Odoo 20 `l10n_gr_edi`.
 *
 * The addon imports `stdnum.gr.vat` and uses `compact` when it formats the
 * Greek invoice number and a Peppol endpoint id (`account_edi_xml_ubl_gr.py`).
 * Validation is not called by the addon, but it is the rest of the same
 * external helper, so it is ported here too.
 */

/** Separators removed by `stdnum.util.clean(number, ' -./:')`. */
const SEPARATORS = /[ ./:-]/g;

/**
 * Minimal Greek VAT representation.
 *
 * `stdnum.gr.vat.compact`: remove ` -./:` separators, upper-case, drop an
 * `EL` or `GR` prefix, and left-pad the old 8-digit format to 9 digits.
 * Odoo 20 uses it at `l10n_gr_edi/models/account_edi_xml_ubl_gr.py:19` and
 * `:84`.
 */
export function greekVatCompact(number: string | null | undefined): string {
  let compact = (number ?? '').replace(SEPARATORS, '').toUpperCase();
  if (compact.startsWith('EL') || compact.startsWith('GR')) {
    compact = compact.slice(2);
  }
  if (compact.length === 8) {
    compact = '0' + compact;
  }
  return compact;
}

/**
 * Check digit for the first eight digits of a Greek VAT number.
 *
 * `stdnum.gr.vat.calc_check_digit`: fold each digit as `checksum * 2 + n`,
 * then `checksum * 2 % 11 % 10`.
 */
export function greekVatCheckDigit(number: string): string {
  let checksum = 0;
  for (const digit of number) {
    checksum = checksum * 2 + Number(digit);
  }
  return String(((checksum * 2) % 11) % 10);
}

/**
 * Whether a Greek VAT number is well-formed (9 digits with a valid check
 * digit).
 *
 * `stdnum.gr.vat.validate`: after `compact`, require digits, length 9, and
 * the computed check digit of the first eight digits equal to the ninth.
 * Odoo's addon never validates VATs itself; this is the external helper's
 * remaining behavior.
 */
export function isValidGreekVat(number: string | null | undefined): boolean {
  const compact = greekVatCompact(number);
  if (!/^\d+$/.test(compact) || compact.length !== 9) {
    return false;
  }
  return greekVatCheckDigit(compact.slice(0, -1)) === compact.slice(-1);
}
