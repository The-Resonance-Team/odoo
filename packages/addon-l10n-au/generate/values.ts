/** Small value helpers shared by the AU bundle and report generators. */

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** `base.au` (or `base.AUD`) -> `AU` (`AUD`); empty -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** Odoo's en_US source text; the AU data has no other language. */
export function translated(base: string): { en_US?: string } {
  return base ? { en_US: base } : {};
}

export function splitList(value: string, separator: string): readonly string[] {
  if (!value) return [];
  return value
    .split(separator)
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

/** This module's xmlid without its namespace; other modules stay qualified. */
export function bareRef(xmlid: string): string {
  return xmlid.startsWith('l10n_au.') ? xmlid.slice('l10n_au.'.length) : xmlid;
}

export interface ParsedTax {
  readonly top: Record<string, string>;
  readonly repartition: Record<string, string>[];
}

/**
 * Group the flat CSV rows of one tax into its top-level values and its
 * repartition lines, mirroring account.chart.template._parse_csv: a row with
 * an `id` starts a record, every slash path in a row appends one entry.
 */
export function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const result = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!result.has(lastId)) result.set(lastId, { top: {}, repartition: [] });
      const record = result.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const record = result.get(lastId);
    if (!record) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const fieldName = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[fieldName] = value;
    }
  }
  return result;
}
