/**
 * One-off generator for the Guinea-Bissau (l10n_gw) data bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_gw sources and emits
 * lib/bundle.json (chart data) and lib/report.json (VAT report structure).
 * Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-gw/generate/bundle.ts
 *
 * ODOO_OLD_DIR defaults to ../odoo-old next to the repository root. The output
 * is committed data: nothing reads odoo-old at runtime. Run `bun fmt` on the
 * package afterwards: oxfmt owns the final layout of the generated JSON.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_gw/data/template/account.tax.group-gw.csv
 *   addons/l10n_gw/data/template/account.tax.group-gw_syscebnl.csv
 *   addons/l10n_gw/data/template/account.tax-gw.csv
 *   addons/l10n_gw/data/template/account.tax-gw_syscebnl.csv
 *   addons/l10n_gw/data/template/account.fiscal.position-gw.csv
 *   addons/l10n_gw/data/template/account.fiscal.position-gw_syscebnl.csv
 *   addons/l10n_gw/data/account_tax_report_data.xml
 *
 * CSV parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): an id row starts a
 * record, a following row without an id continues the last record and adds one
 * repartition line per row (create_added is per row). The generator asserts
 * every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { reportBundle } from './report';
import { TAX_TAG_DELIMITER, boolOf, splitList, translated } from './shared';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR
  ? resolve(process.env.ODOO_OLD_DIR)
  : resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_gw');
const ODOO_REV = 'Odoo 20 @67611077d3ee';

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

// --- account.tax CSV folding (_parse_csv) -----------------------------------
interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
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
    const record = result.get(lastId);
    if (!record) continue;
    let created = false;
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const field = key.slice(key.indexOf('/') + 1);
      if (!created) {
        record.repartition.push({});
        created = true;
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[field] = value;
    }
  }
  return result;
}

interface ChartSpec {
  readonly template: string;
  readonly taxFile: string;
  readonly groupFile: string;
  readonly fiscalPositionFile: string;
}

const CHARTS: readonly ChartSpec[] = [
  {
    template: 'gw',
    taxFile: 'data/template/account.tax-gw.csv',
    groupFile: 'data/template/account.tax.group-gw.csv',
    fiscalPositionFile: 'data/template/account.fiscal.position-gw.csv',
  },
  {
    template: 'gw_syscebnl',
    taxFile: 'data/template/account.tax-gw_syscebnl.csv',
    groupFile: 'data/template/account.tax.group-gw_syscebnl.csv',
    fiscalPositionFile: 'data/template/account.fiscal.position-gw_syscebnl.csv',
  },
];

// --- chart bundle -----------------------------------------------------------
async function chartBundle(spec: ChartSpec): Promise<Record<string, unknown>> {
  const taxRows = await readCsv(spec.taxFile);
  const groupRows = await readCsv(spec.groupFile);
  const fiscalPositionRows = await readCsv(spec.fiscalPositionFile);
  const parsed = parseTaxCsv(taxRows);
  const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

  const taxGroups = groupRows.map((row) => ({
    xmlid: row['id'],
    name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
  }));

  const fiscalPositions = fiscalPositionRows.map((row) => ({
    xmlid: row['id'],
    sequence: Number(row['sequence'] || 0),
    name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
    autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
    vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
    countryRef: row['country_id'] || null,
  }));

  const taxes = taxXmlids.map((xmlid) => {
    const record = parsed.get(xmlid);
    if (!record) throw new Error(`internal: missing parsed tax ${xmlid}`);
    const top = record.top;
    const isGroup = top['amount_type'] === 'group';
    return {
      xmlid,
      name: translated(top['name'] ?? '', top['name@fr'] ?? ''),
      description:
        top['description'] || top['description@fr']
          ? translated(top['description'] ?? '', top['description@fr'] ?? '')
          : null,
      invoiceLabel:
        top['invoice_label'] || top['invoice_label@fr']
          ? translated(top['invoice_label'] ?? '', top['invoice_label@fr'] ?? '')
          : null,
      amount: isGroup ? null : (top['amount'] ?? null),
      amountType: top['amount_type'] || 'percent',
      typeTaxUse: top['type_tax_use'] ?? '',
      active: boolOf(top['active'] ?? '') ?? true,
      taxGroupXmlid: top['tax_group_id'] || null,
      childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
      originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
      fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
      priceIncludeOverride: top['price_include_override'] || null,
      includeBaseAmount: false,
      repartitionLines: record.repartition.map((line) => ({
        repartitionType: line['repartition_type'] ?? '',
        documentType: line['document_type'] ?? '',
        accountXmlid: line['account_id'] || null,
        tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
        factorPercent: line['factor_percent'] || null,
      })),
    };
  });

  const repartitionLines = taxes.reduce((n, tax) => n + tax.repartitionLines.length, 0);
  const tagNames = [
    ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((l) => l.tagNames))),
  ];
  if (taxGroups.length !== 4) throw new Error(`tax groups: expected 4, got ${taxGroups.length}`);
  if (fiscalPositions.length !== 2)
    throw new Error(`fiscal positions: expected 2, got ${fiscalPositions.length}`);
  if (taxes.length !== 12) throw new Error(`taxes: expected 12, got ${taxes.length}`);
  if (repartitionLines !== 48)
    throw new Error(`repartition lines: expected 48, got ${repartitionLines}`);
  if (tagNames.length !== 12) throw new Error(`tag names: expected 12, got ${tagNames.length}`);

  return { taxGroups, fiscalPositions, taxes };
}

// --- main -------------------------------------------------------------------
const charts = Object.fromEntries(
  await Promise.all(CHARTS.map(async (spec) => [spec.template, await chartBundle(spec)] as const)),
);
const bundle = {
  provenance: {
    odoo: ODOO_REV,
    sources: CHARTS.flatMap((c) => [c.groupFile, c.taxFile, c.fiscalPositionFile]),
  },
  charts,
};
const report = await reportBundle(l10nDir, ODOO_REV);

const libDir = resolve(generatorDir, '../lib');
await Bun.write(resolve(libDir, 'bundle.json'), JSON.stringify(bundle, null, 2) + '\n');
await Bun.write(resolve(libDir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
process.stdout.write('wrote lib/bundle.json and lib/report.json\n');
