// Text values read from a FatturaPA XML node.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py:36-44
//   get_text / get_float
// and Python string.capwords, used by _l10n_it_edi_get_partner_info.

/** get_text (:36-38): the stripped texts of the nodes, the first one or '' when `many` is false. */
export function xmlText(
  texts: readonly (string | null | undefined)[],
  many = false,
): string | string[] {
  const values = texts.filter((text): text is string => Boolean(text)).map((text) => text.trim());
  if (many) return values;
  return values[0] || '';
}

/** get_float (:40-44): the text as a float, 0.0 when it does not parse. */
export function xmlFloat(text: string | null | undefined): number {
  if (!text) return 0.0;
  const value = Number(text.trim());
  return Number.isNaN(value) ? 0.0 : value;
}

/** Python string.capwords: capitalize each whitespace-separated word, join with one space. */
export function capwords(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}
