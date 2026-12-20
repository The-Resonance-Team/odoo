/**
 * CSV value readers for the LT template data. Odoo stores translations as
 * `field@lang` columns; the Lithuanian res.lang code is lt_LT.
 */
export interface TranslatedText {
  readonly en_US?: string;
  readonly lt_LT?: string;
}

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** The last xmlid segment is the res.country code, e.g. base.lt -> LT. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

export function translated(base: string, lt: string): TranslatedText {
  const out: { en_US?: string; lt_LT?: string } = {};
  if (base) out.en_US = base;
  if (lt) out.lt_LT = lt;
  return out;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
