/**
 * Odoo chart-template CSV grouping, shared by the German bundle generator.
 *
 * `_parse_csv` (addons/account/models/chart_template.py:1346-1398) reads one
 * CSV row at a time: a row with an id starts a record, and every
 * `field/subfield` column of a row adds one entry to that record's one2many
 * list. These helpers reproduce that grouping for account.tax repartition
 * lines and account.fiscal.position account mappings.
 */

export interface ParsedRepartition {
  readonly top: Record<string, string>;
  readonly repartition: Record<string, string>[];
}

/** Group continuation rows of a one2many column into separate records. */
export function parseTaxCsv(
  rows: readonly Record<string, string>[],
): Map<string, ParsedRepartition> {
  const res = new Map<string, ParsedRepartition>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, repartition: [] });
      const rec = res.get(lastId);
      if (rec) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          rec.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const rec = res.get(lastId);
    if (!rec) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const pathStr = key.slice(0, slash);
      const fname = key.slice(slash + 1);
      if (!createdPaths.has(pathStr)) {
        createdPaths.add(pathStr);
        rec.repartition.push({});
      }
      const line = rec.repartition[rec.repartition.length - 1];
      if (line) line[fname] = value;
    }
  }
  return res;
}

export interface ParsedFiscalPosition {
  readonly top: Record<string, string>;
  readonly accountMappings: { readonly sourceXmlid: string; readonly destXmlid: string }[];
}

export function parseFiscalPositionCsv(
  rows: readonly Record<string, string>[],
): Map<string, ParsedFiscalPosition> {
  const res = new Map<string, ParsedFiscalPosition>();
  let last: ParsedFiscalPosition | null = null;
  for (const row of rows) {
    if (row['id']) {
      const top: Record<string, string> = {};
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        top[key] = value;
      }
      last = { top, accountMappings: [] };
      res.set(row['id'], last);
      continue;
    }
    if (!last) continue;
    const source = row['account_ids/account_src_id'] ?? '';
    const dest = row['account_ids/account_dest_id'] ?? '';
    if (source || dest) last.accountMappings.push({ sourceXmlid: source, destXmlid: dest });
  }
  return res;
}
