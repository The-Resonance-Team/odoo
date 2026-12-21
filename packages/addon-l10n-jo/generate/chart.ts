/**
 * CSV chart data of l10n_jo (Odoo 20) as typed bundle rows.
 *
 * Parsing follows account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty cells are
 * skipped, boolean/int/float cells are Python literals and char cells are
 * stripped. Columns Odoo never sets are not invented: a row field is null
 * when the CSV left it empty, so a consumer applies the Odoo default.
 */
import type {
  JoAccountBundleRow,
  JoFiscalPositionBundleRow,
  JoRepartitionBundleRow,
  JoTaxBundleRow,
  JoTaxGroupBundleRow,
} from '../lib/bundle';
import { boolOf, countryCodeOf, optionalTranslated, splitList, translated } from './values';

type CsvRow = Readonly<Record<string, string>>;

/** account.account-jo_standard.csv rows, in file order. */
export function accountsFrom(rows: readonly CsvRow[]): JoAccountBundleRow[] {
  return rows.map((r) => ({
    xmlid: r['id'] ?? '',
    name: translated(r['name'] ?? '', r['name@ar_001'] ?? ''),
    code: r['code'] || null,
    accountType: r['account_type'] ?? '',
    reconcile: boolOf(r['reconcile'] ?? ''),
    nonTrade: boolOf(r['non_trade'] ?? ''),
    active: boolOf(r['active'] ?? ''),
    parentXmlid: r['parent_id'] || null,
  }));
}

/** account.tax.group-jo_standard.csv rows, in file order. */
export function taxGroupsFrom(rows: readonly CsvRow[]): JoTaxGroupBundleRow[] {
  return rows.map((r) => ({
    xmlid: r['id'] ?? '',
    name: translated(r['name'] ?? '', r['name@ar_001'] ?? ''),
    // Every JO tax group declares base.jo; the fallback is the template country.
    countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'JO',
  }));
}

/** account.fiscal.position-jo_standard.csv rows, in file order. */
export function fiscalPositionsFrom(rows: readonly CsvRow[]): JoFiscalPositionBundleRow[] {
  return rows.map((r) => ({
    xmlid: r['id'] ?? '',
    name: translated(r['name'] ?? '', r['name@ar_001'] ?? ''),
    // The CSV sets the sequence, so no Odoo Integer default is involved here.
    sequence: Number(r['sequence'] || '0'),
    autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
    countryCode: countryCodeOf(r['country_id'] ?? ''),
  }));
}

interface ParsedTax {
  readonly top: Record<string, string>;
  readonly repartition: Record<string, string>[];
}

/**
 * Group the tax CSV into one record per `id` plus its repartition lines.
 * A row with an id opens a new record and its inline repartition columns
 * start the first line; continuation rows (empty id) add the following
 * lines. Mirrors the nested one2many handling of _parse_csv.
 */
export function parseTaxCsv(rows: readonly CsvRow[]): Map<string, ParsedTax> {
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

/** account.tax-jo_standard.csv records, one per top-level id, in file order. */
export function taxesFrom(rows: readonly CsvRow[]): JoTaxBundleRow[] {
  const parsed = parseTaxCsv(rows);
  return rows
    .filter((r) => r['id'])
    .map((r) => {
      const xmlid = r['id'] as string;
      const rec = parsed.get(xmlid);
      if (!rec) throw new Error(`internal: missing parsed tax ${xmlid}`);
      const top = rec.top;
      return {
        xmlid,
        name: translated(top['name'] ?? '', top['name@ar_001'] ?? ''),
        description: optionalTranslated(top['description'] ?? '', top['description@ar_001'] ?? ''),
        invoiceLabel: optionalTranslated(top['invoice_label'] ?? '', ''),
        // Exact CSV decimal text; the Odoo amount default 0.0 applies when empty.
        amount: top['amount'] || null,
        amountType: top['amount_type'] || 'percent',
        typeTaxUse: top['type_tax_use'] ?? '',
        taxGroupXmlid: top['tax_group_id'] || null,
        fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
        originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
        active: boolOf(top['active'] ?? '') ?? true,
        includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
        priceIncludeOverride: top['price_include_override'] || null,
        repartitionLines: rec.repartition.map((line): JoRepartitionBundleRow => ({
          repartitionType: line['repartition_type'] ?? '',
          documentType: line['document_type'] ?? '',
          // TAX_TAG_DELIMITER in Odoo: one cell can carry several tag names.
          tagNames: splitList(line['tag_ids'] ?? '', '||'),
          accountXmlid: line['account_id'] || null,
        })),
      };
    });
}
