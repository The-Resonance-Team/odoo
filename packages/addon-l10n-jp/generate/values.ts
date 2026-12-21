export interface GeneratedText {
  en_US?: string;
  ja_JP?: string;
}

/** Odoo's str2bool for CSV booleans; null when the column is absent or empty. */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.jp' -> 'JP'. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** The en_US msgid plus the ja_JP CSV translation column, when present. */
export function translated(base: string, translation: string): GeneratedText {
  const out: GeneratedText = {};
  if (base) out.en_US = base;
  if (translation) out.ja_JP = translation;
  return out;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
