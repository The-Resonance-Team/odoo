import type { IqTranslatedText } from '../lib/bundle';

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

/**
 * Translated text of one CSV column family (`name`, `name@ar_001`, ...):
 * the base column is en_US, each suffix is the language code.
 */
export function translated(row: Record<string, string>, base: string): IqTranslatedText {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(row)) {
    if (!value) continue;
    if (key === base) out['en_US'] = value;
    else if (key.startsWith(base + '@')) out[key.slice(base.length + 1)] = value;
  }
  return out as IqTranslatedText;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
