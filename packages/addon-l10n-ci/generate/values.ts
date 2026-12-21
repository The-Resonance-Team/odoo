/** Translating, splitting and coercing helpers shared by the generators. */

/** Odoo translated text: the en_US source plus an optional inline fr_FR. */
export interface TranslatedText {
  en_US?: string;
  fr_FR?: string;
}

/** Build a translated text, omitting empty languages. */
export function translated(english: string, french: string): TranslatedText {
  const value: TranslatedText = {};
  if (english) value.en_US = english;
  if (french) value.fr_FR = french;
  return value;
}

/** Split a CSV list column; empty values give an empty list. */
export function splitList(value: string, separator: string): string[] {
  return value ? value.split(separator) : [];
}

/**
 * Odoo's CSV boolean coercion (ast.literal_eval on the field value): '1' and
 * 'True' are true, '0' and 'False' false, empty is unset.
 */
export function boolOf(value: string): boolean | null {
  if (value === '1' || value === 'True' || value === 'true') return true;
  if (value === '0' || value === 'False' || value === 'false') return false;
  return null;
}

/** 'base.ci' -> 'CI'; empty or non-country references give null. */
export function countryCodeOf(ref: string): string | null {
  const match = /^base\.([a-z]{2})$/.exec(ref);
  return match ? (match[1] as string).toUpperCase() : null;
}
