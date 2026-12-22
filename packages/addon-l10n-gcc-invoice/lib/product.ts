/**
 * Python's `\s` for `str` patterns is Unicode whitespace, which is
 * JavaScript's `\s` plus the C0 separators and NEL; `\p{Nd}` is Python's
 * Unicode `\d` (every decimal digit, not just ASCII). The extra characters are
 * built from their code points so the source carries no control characters.
 */
const EXTRA_PYTHON_SPACE = String.fromCharCode(0x1c, 0x1d, 0x1e, 0x1f, 0x85);
const NUMERAL_SPACE_ARABIC = new RegExp(
  `(\\p{Nd})[\\s${EXTRA_PYTHON_SPACE}]([\\u0600-\\u06ff])`,
  'gu',
);

/**
 * `product.product._compute_display_name`
 * (`odoo-old/addons/l10n_gcc_invoice/models/product.py:11-24`): after the
 * normal display-name compute, force a double space between a numeral and a
 * following Arabic character separated by one whitespace character. The
 * normal compute is out of scope; the already computed name is the input.
 */
export function arabicNumeralSpacing(displayName: string): string {
  return displayName.replace(NUMERAL_SPACE_ARABIC, '$1  $2');
}
