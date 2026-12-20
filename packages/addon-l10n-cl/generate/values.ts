export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function intOf(value: string): number | null {
  return value === '' ? null : Number.parseInt(value, 10);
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

/** Odoo's translated columns: `name` plus `name@locale` siblings. */
export function translations(row: Record<string, string>, field: string): Record<string, string> {
  const out: Record<string, string> = {};
  const base = row[field];
  if (base) out.en_US = base;
  for (const [key, value] of Object.entries(row)) {
    if (!value) continue;
    const at = key.indexOf('@');
    if (at === -1 || key.slice(0, at) !== field) continue;
    out[key.slice(at + 1)] = value;
  }
  return out;
}
