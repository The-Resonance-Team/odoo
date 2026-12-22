export interface TranslatedText {
  readonly en_US?: string;
  readonly uk_UA?: string;
}

/** Odoo CSV booleans: "True"/"1" and "False"/"0"; empty means the field was not set. */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** Odoo's `base.ua` xmlid country suffix as an ISO alpha-2 code. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/**
 * The base value is the en_US text and the `@uk_UA` column is its translation.
 * Missing sides are omitted rather than stored as empty strings.
 */
export function translated(en: string, uk: string): TranslatedText {
  const out: { en_US?: string; uk_UA?: string } = {};
  if (en) out.en_US = en;
  if (uk) out.uk_UA = uk;
  return out;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
