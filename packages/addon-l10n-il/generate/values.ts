/**
 * Value decoders shared by the IL generators. They mirror what Odoo's XML/CSV
 * loaders and chart-template parser do to the raw template values, nothing more.
 */

/** A translated char value: Odoo stores one jsonb entry per language. */
export interface TranslatedText {
  readonly en_US?: string;
  readonly he_IL?: string;
}

/** `ast.literal_eval` for the boolean columns ('True'/'False'), null when empty. */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** `base.<code>` xmlid to the upper-case country code; null when empty. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/**
 * The English source text plus its Hebrew translation. Odoo keeps the source
 * in en_US and the `name@he_IL` column in he_IL; an empty side is omitted.
 */
export function translated(base: string, he: string): TranslatedText {
  const text: { en_US?: string; he_IL?: string } = {};
  if (base) text.en_US = base;
  if (he) text.he_IL = he;
  return text;
}

/** Comma (or `||`) separated xmlid/name list, empty entries dropped. */
export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
