/** Text pair of the bundle: the en_US source and Odoo's sr@latin translation. */
export interface TextPair {
  en_US?: string;
  sr_Latn?: string;
}

/**
 * Odoo CSV booleans go through ast.literal_eval (chart_template.py:1364-1367),
 * so 'True'/'False' and '1'/'0' all appear; empty means "not set" (default).
 */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** base.rs -> RS. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** The CSV's base column plus its @sr@latin translation column, when present. */
export function textPair(base: string, latin: string): TextPair {
  const out: TextPair = {};
  if (base) out.en_US = base;
  if (latin) out.sr_Latn = latin;
  return out;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
