/** Value coercions shared by the one-off generators (Odoo's CSV value types). */

/** Odoo booleans are 'True'/'False' in template CSVs (ast.literal_eval in _parse_csv). */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.ug' -> 'UG'; '' -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** The English source text of a template label. */
export function translated(base: string, extra: string): { en_US?: string } {
  const text = base || extra;
  return text ? { en_US: text } : {};
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
