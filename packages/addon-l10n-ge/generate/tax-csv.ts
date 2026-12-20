import { splitList } from './values';

/** One account.tax record as Odoo's _parse_csv builds it. */
export interface ParsedTax {
  readonly top: Readonly<Record<string, string>>;
  readonly repartition: readonly Readonly<Record<string, string>>[];
}

/**
 * Reproduces account.chart.template._parse_csv for the tax CSV
 * (addons/account/models/chart_template.py:1347-1400): a row without an id
 * continues the previous record, every repartition path opens one command per
 * row, and empty values are skipped so Odoo's field defaults stay in charge.
 */
export function parseTaxCsv(rows: readonly Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<
    string,
    { top: Record<string, string>; repartition: Record<string, string>[] }
  >();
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

export function taxXmlids(rows: readonly Record<string, string>[]): readonly string[] {
  return rows.filter((row) => row['id']).map((row) => row['id'] as string);
}

export interface TaxBundleRow {
  readonly xmlid: string;
  readonly name: { en_US?: string; ka?: string };
  readonly description: { en_US?: string; ka?: string } | null;
  readonly invoiceLabel: { en_US?: string; ka?: string } | null;
  /** Exact CSV decimal text; null means the CSV left it to Odoo's 0.0 default. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly taxExigibility: string | null;
  readonly repartitionLines: readonly {
    readonly repartitionType: string;
    readonly documentType: string;
    readonly factorPercent: string;
    readonly useInTaxClosing: boolean | null;
    readonly tagNames: readonly string[];
    readonly accountXmlid: string | null;
  }[];
}

export function toTaxBundleRows(
  parsed: ReadonlyMap<string, ParsedTax>,
  xmlids: readonly string[],
  translated: (base: string, extra: string) => { en_US?: string; ka?: string },
  boolOf: (value: string) => boolean | null,
): readonly TaxBundleRow[] {
  return xmlids.map((xmlid) => {
    const rec = parsed.get(xmlid);
    if (!rec) throw new Error(`internal: missing parsed tax ${xmlid}`);
    const top = rec.top;
    return {
      xmlid,
      name: translated(top['name'] ?? '', top['name@ka'] ?? ''),
      description:
        top['description'] || top['description@ka']
          ? translated(top['description'] ?? '', top['description@ka'] ?? '')
          : null,
      invoiceLabel:
        top['invoice_label'] || top['invoice_label@ka']
          ? translated(top['invoice_label'] ?? '', top['invoice_label@ka'] ?? '')
          : null,
      amount: top['amount'] ?? null,
      // No amount_type column on a row means Odoo's 'percent' default.
      amountType: top['amount_type'] || 'percent',
      typeTaxUse: top['type_tax_use'] ?? '',
      taxGroupXmlid: top['tax_group_id'] || null,
      originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
      fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
      taxExigibility: top['tax_exigibility'] || null,
      repartitionLines: rec.repartition.map((line) => ({
        repartitionType: line['repartition_type'] ?? '',
        documentType: line['document_type'] ?? '',
        // Odoo Float default when the column is empty.
        factorPercent: line['factor_percent'] ?? '100',
        useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
        tagNames: splitList(line['tag_ids'] ?? '', '||'),
        accountXmlid: line['account_id'] || null,
      })),
    };
  });
}
