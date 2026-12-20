/**
 * Value mapping shared by the l10n_ma bundle generator.
 *
 * Odoo's chart-template CSV loader skips empty values and converts booleans
 * with str2bool (addons/account/models/chart_template.py:1347-1400); a row
 * without an `id` continues the last record and contributes at most one
 * one2many entry per row.
 */
export interface TranslatedText {
  en_US?: string;
  fr?: string;
  ar?: string;
}

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.ma' -> 'MA' (the ISO code stored on res.country.code); empty -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** The @fr / @ar suffixes are Odoo generic locales (chart_template.py:1534-1536). */
export function translated(base: string, fr: string, ar: string): TranslatedText {
  const out: TranslatedText = {};
  if (base) out.en_US = base;
  if (fr) out.fr = fr;
  if (ar) out.ar = ar;
  return out;
}

export function splitList(value: string, separator: string): string[] {
  if (!value) return [];
  return value.split(separator).filter((item) => item !== '');
}

export interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/**
 * account.tax CSV rows, grouped like _parse_csv: one record per `id` row, and
 * one repartition entry per row that carries repartition_line_ids values
 * (continuation rows included).
 */
export function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const parsed = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      parsed.set(lastId, { top: {}, repartition: [] });
    }
    const record = parsed.get(lastId);
    if (!record) continue;
    let createdPath = '';
    for (const [key, value] of Object.entries(row)) {
      if (!value) continue;
      if (!key.includes('/')) {
        if (key !== 'id') record.top[key] = value;
        continue;
      }
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (path !== createdPath) {
        createdPath = path;
        record.repartition.push({});
      }
      record.repartition[record.repartition.length - 1][field] = value;
    }
  }
  return parsed;
}
