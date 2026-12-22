/** CSV value helpers shared by the chart and report generators. */

/** Odoo boolean CSV text ('True'/'False'/'1'/'0'); null when the cell is empty. */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** English source text as a translated-text record; empty text stays empty. */
export function translated(text: string): { en_US?: string } {
  return text ? { en_US: text } : {};
}

/** Split a delimited Odoo relational cell, dropping empty entries. */
export function splitList(value: string, separator: string): readonly string[] {
  if (!value) return [];
  return value.split(separator).filter((entry) => entry !== '');
}

/** 'base.rw' -> 'RW'; null for an empty cell. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const code = xmlid.split('.').pop() ?? '';
  return code === '' ? null : code.toUpperCase();
}
