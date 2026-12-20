/** One translatable text: en_US msgid plus the Georgian (ka) translation when present. */
export interface Translated {
  readonly en_US?: string;
  readonly ka?: string;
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

export function translated(base: string, extra: string): Translated {
  const text: { en_US?: string; ka?: string } = {};
  if (base) text.en_US = base;
  if (extra) text.ka = extra;
  return text;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
