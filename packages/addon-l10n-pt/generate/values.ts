export interface TranslatedText {
  readonly en_US?: string;
  readonly pt_PT?: string;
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

/** The English cell plus its @pt translation cell, when one is present. */
export function translated(base: string, pt: string): TranslatedText {
  const text: { en_US?: string; pt_PT?: string } = {};
  if (base) text.en_US = base;
  if (pt) text.pt_PT = pt;
  return text;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

export function intOf(value: string): number | null {
  if (value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) throw new Error(`not an integer: ${value}`);
  return parsed;
}
