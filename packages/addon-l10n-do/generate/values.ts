export interface TranslatedText {
  readonly en_US?: string;
  readonly es?: string;
}

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** Odoo's translated field value: the English msgid plus the Spanish translation when present. */
export function translated(base: string, es: string): TranslatedText {
  const text: { en_US?: string; es?: string } = {};
  if (base) text.en_US = base;
  if (es) text.es = es;
  return text;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
