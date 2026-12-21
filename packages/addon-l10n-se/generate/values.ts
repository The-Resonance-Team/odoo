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

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

/**
 * A translated CSV cell: the base column is en_US and every `field@lang`
 * column of the same row adds one locale (Odoo chart_template.py:1550-1580).
 */
export interface TranslatedText {
  readonly en_US?: string;
  readonly sv_SE?: string;
}

export function translatedOf(fields: Record<string, string>, field: string): TranslatedText {
  const out: { en_US?: string; sv_SE?: string } = {};
  const base = fields[field] ?? '';
  if (base) out.en_US = base;
  for (const [key, value] of Object.entries(fields)) {
    if (!value) continue;
    const at = key.indexOf('@');
    if (at === -1) continue;
    if (key.slice(0, at) !== field) continue;
    const lang = key.slice(at + 1);
    if (lang === 'sv_SE') out.sv_SE = value;
  }
  return out;
}
