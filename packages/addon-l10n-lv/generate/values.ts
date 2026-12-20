export interface RawTranslatedText {
  readonly en_US?: string;
  readonly lv_LV?: string;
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

/** Odoo CSV translation columns: field is en_US, field@xx is the translation. */
export function translated(base: string, extra: string): RawTranslatedText {
  const res: { en_US?: string; lv_LV?: string } = {};
  if (base) res.en_US = base;
  if (extra) res.lv_LV = extra;
  return res;
}

export function splitList(value: string, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
