/** Value helpers shared by the l10n_eg bundle generators. */

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function boolOr(value: string, fallback: boolean): boolean {
  return boolOf(value) ?? fallback;
}

export function intOr(value: string, fallback: number): number {
  if (value === '') return fallback;
  return Number(value);
}

/** base.eg -> EG; empty -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** Odoo's translated columns: the source text plus its @lang siblings. */
export function translatedText(en: string, ar: string): { en_US?: string; ar_001?: string } {
  const text: { en_US?: string; ar_001?: string } = {};
  if (en) text.en_US = en;
  if (ar) text.ar_001 = ar;
  return text;
}

export function splitList(value: string, separator: string): string[] {
  if (!value) return [];
  return value
    .split(separator)
    .map((part) => part.trim())
    .filter((part) => part !== '');
}
