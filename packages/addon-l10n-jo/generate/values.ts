/** Shared cell-value conversions for the Jordan bundle generator. */

/** Odoo csv boolean cell: True/False (or 1/0); empty means "not set". */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** Turn an xmlid such as base.jo into the upper-case country code JO. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

export interface TranslatedText {
  readonly en_US?: string;
  readonly ar_001?: string;
}

/** A translated value: en_US source plus the optional ar_001 column. */
export function translated(en: string, ar: string): TranslatedText {
  const out: { en_US?: string; ar_001?: string } = {};
  if (en) out.en_US = en;
  if (ar) out.ar_001 = ar;
  return out;
}

/** A translated value, or null when neither language has text. */
export function optionalTranslated(en: string, ar: string): TranslatedText | null {
  const text = translated(en, ar);
  return text.en_US || text.ar_001 ? text : null;
}

/** Split a comma/pipe separated xmlid list, dropping empties. */
export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
