/** Bundle translation shape: the source suffix is the language key. */
export interface TranslatedText {
  en_US?: string;
  es?: string;
  es_419?: string;
}

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

/** A translation column field@lang becomes one entry per language. */
export function translated(base: string, suffixes: Record<string, string>): TranslatedText {
  const out: TranslatedText = {};
  if (base) out.en_US = base;
  for (const [lang, value] of Object.entries(suffixes)) {
    if (value) out[lang as 'es' | 'es_419'] = value;
  }
  return out;
}

export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}
