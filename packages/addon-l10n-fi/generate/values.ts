/** Shared value mappings for the Finnish CSV/XML generators. */
export interface TranslatedText {
  en_US?: string;
  fi_FI?: string;
}

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.fi' -> 'FI' (the res.country.code), empty -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

export function translated(base: string, fi: string): TranslatedText {
  const out: TranslatedText = {};
  if (base) out.en_US = base;
  if (fi) out.fi_FI = fi;
  return out;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
