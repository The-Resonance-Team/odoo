/** Value mapping shared by the l10n_kz bundle generators. */

export interface TranslatedText {
  en_US?: string;
  ru?: string;
}

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.kz' -> 'KZ'; empty -> null (res.country.code). */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

export function translated(base: string, ru: string): TranslatedText {
  const out: TranslatedText = {};
  if (base) out.en_US = base;
  if (ru) out.ru = ru;
  return out;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
