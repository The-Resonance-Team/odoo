/**
 * Record assembly for the DK chart CSVs, mirroring
 * account.chart.template._parse_csv (addons/account/models/chart_template.py:
 * 1347-1400): a row with an `id` starts a record; following rows without one
 * are continuations. A continuation appends one repartition line (tax) or one
 * account mapping (fiscal position) per slash-path group in the row.
 */
export interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

export function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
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
  top: Record<string, string>;
  accountMappings: { srcXmlid: string; destXmlid: string }[];
}

export function parseFiscalPositionCsv(
  rows: Record<string, string>[],
): Map<string, ParsedFiscalPosition> {
  const res = new Map<string, ParsedFiscalPosition>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, accountMappings: [] });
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
    const src = row['account_ids/account_src_id'] ?? '';
    const dest = row['account_ids/account_dest_id'] ?? '';
    if (src || dest) rec.accountMappings.push({ srcXmlid: src, destXmlid: dest });
  }
  return res;
}
