export interface ParsedTax {
  readonly top: Record<string, string>;
  readonly repartition: Record<string, string>[];
}

/**
 * account.tax CSV rows: a row with an id starts a record, following rows
 * without one append repartition lines (account.chart.template._parse_csv,
 * chart_template.py:1347-1400).
 */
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
  readonly top: Record<string, string>;
  readonly accountMappings: { srcXmlid: string; destXmlid: string }[];
}

/** account.fiscal.position CSV rows, including account_ids continuations. */
export function parseFiscalPositions(
  rows: Record<string, string>[],
): Map<string, ParsedFiscalPosition> {
  const records = new Map<string, ParsedFiscalPosition>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!records.has(lastId)) records.set(lastId, { top: {}, accountMappings: [] });
      const rec = records.get(lastId);
      if (rec) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          rec.top[key] = value;
        }
      }
    }
    const rec = records.get(lastId);
    if (!rec) continue;
    const srcXmlid = row['account_ids/account_src_id'] ?? '';
    const destXmlid = row['account_ids/account_dest_id'] ?? '';
    if (srcXmlid || destXmlid) rec.accountMappings.push({ srcXmlid, destXmlid });
  }
  return records;
}
