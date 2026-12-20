/**
 * One-off generator for the Congo (l10n_cg) tax bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_cg template CSVs and
 * emits lib/bundle.json. Run from the repository root with the odoo-old
 * checkout path when it is not a sibling of this repository:
 *
 *   bun run packages/addon-l10n-cg/generate/bundle.ts /path/to/odoo-old
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_cg/data/template/account.tax-cg.csv
 *   addons/l10n_cg/data/template/account.tax.group-cg.csv
 *   addons/l10n_cg/data/template/account.fiscal.position-cg.csv
 *   addons/l10n_cg/data/template/account.tax-cg_syscebnl.csv
 *   addons/l10n_cg/data/template/account.tax.group-cg_syscebnl.csv
 *   addons/l10n_cg/data/template/account.fiscal.position-cg_syscebnl.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): empty values are
 * skipped, a row without an id continues the previous record, and
 * slash-separated keys append one2many commands. Odoo defaults the
 * amount_type to 'percent' and the repartition factor to 100.
 *
 * The tax account references (pcg_*, syscebnl_*) point at accounts of the
 * l10n_syscohada parent module, which this package does not port; they are
 * carried as xmlids and counted, never resolved here.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, nullableTranslated, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.argv[2] ?? process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const templateDir = resolve(odooRoot, 'addons/l10n_cg/data/template');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const CHARTS = [
  {
    code: 'cg',
    parentTemplate: 'syscohada',
    tax: 'account.tax-cg.csv',
    group: 'account.tax.group-cg.csv',
    position: 'account.fiscal.position-cg.csv',
  },
  {
    code: 'cg_syscebnl',
    parentTemplate: 'syscebnl',
    tax: 'account.tax-cg_syscebnl.csv',
    group: 'account.tax.group-cg_syscebnl.csv',
    position: 'account.fiscal.position-cg_syscebnl.csv',
  },
] as const;

async function readCsv(name: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(templateDir, name)).text()));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** Same grouping as Odoo's _parse_csv: id rows open a record, empty ids continue it. */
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
    const record = lastId ? result.get(lastId) : undefined;
    if (!record) continue;
    let createdPath = false;
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const fieldName = key.slice(slash + 1);
      if (!createdPath) {
        createdPath = true;
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[fieldName] = value;
    }
  }
  return result;
}

const charts: Record<string, unknown> = {};
const allTagNames = new Set<string>();
const allAccountRefs = new Set<string>();
const counts = {
  charts: 0,
  taxGroups: 0,
  fiscalPositions: 0,
  taxes: 0,
  repartitionLines: 0,
  tagNames: 0,
  fiscalPositionLinks: 0,
  originalTaxLinks: 0,
  childrenTaxLinks: 0,
};

async function readChartSources(chart: (typeof CHARTS)[number]) {
  const [taxRows, groupRows, positionRows] = await Promise.all([
    readCsv(chart.tax),
    readCsv(chart.group),
    readCsv(chart.position),
  ]);
  return { chart, taxRows, groupRows, positionRows };
}

const sources = await Promise.all(CHARTS.map(readChartSources));

for (const { chart, taxRows, groupRows, positionRows } of sources) {
  const parsed = parseTaxCsv(taxRows);
  const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

  const taxGroups = groupRows.map((row) => ({
    xmlid: row['id'],
    name: translated(row, 'name'),
  }));

  const fiscalPositions = positionRows.map((row) => ({
    xmlid: row['id'],
    sequence: Number(row['sequence'] || '0'),
    name: translated(row, 'name'),
    autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
    vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
    countryXmlid: row['country_id'] || null,
    countryGroupXmlid: row['country_group_id'] || null,
  }));

  const taxes = taxXmlids.map((xmlid) => {
    const record = parsed.get(xmlid);
    if (!record) throw new Error(`internal: missing parsed record for ${xmlid}`);
    const top = record.top;
    return {
      xmlid,
      name: translated(top, 'name'),
      description: nullableTranslated(top, 'description'),
      invoiceLabel: nullableTranslated(top, 'invoice_label'),
      active: boolOf(top['active'] ?? '') ?? true,
      amount: top['amount'] ?? null,
      amountType: top['amount_type'] || 'percent',
      typeTaxUse: top['type_tax_use'] ?? '',
      taxGroupXmlid: top['tax_group_id'] || null,
      childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
      fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
      originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
      repartitionLines: record.repartition.map((line) => ({
        repartitionType: line['repartition_type'] ?? '',
        documentType: line['document_type'] ?? '',
        factorPercent: line['factor_percent'] ?? '100',
        tagNames: splitList(line['tag_ids'] ?? '', '||'),
        accountXmlid: line['account_id'] || null,
      })),
    };
  });

  const groupXmlids = new Set(taxGroups.map((group) => group.xmlid));
  const positionXmlids = new Set(fiscalPositions.map((position) => position.xmlid));
  const taxXmlidSet = new Set(taxXmlids);
  if (taxXmlidSet.size !== taxXmlids.length)
    throw new Error(`duplicate tax xmlid in ${chart.code}`);
  for (const tax of taxes) {
    if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
      throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
    }
    for (const child of tax.childrenTaxXmlids) {
      if (!taxXmlidSet.has(child)) {
        throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
      }
    }
    for (const position of tax.fiscalPositionXmlids) {
      if (!positionXmlids.has(position)) {
        throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
      }
    }
    for (const original of tax.originalTaxXmlids) {
      if (!taxXmlidSet.has(original)) {
        throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
      }
    }
    for (const line of tax.repartitionLines) {
      if (!line.accountXmlid) continue;
      allAccountRefs.add(line.accountXmlid);
      if (!/^(pcg|syscebnl)_/.test(line.accountXmlid)) {
        throw new Error(`unexpected repartition account ${line.accountXmlid}`);
      }
    }
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) allTagNames.add(tag);
    }
  }

  counts.charts += 1;
  counts.taxGroups += taxGroups.length;
  counts.fiscalPositions += fiscalPositions.length;
  counts.taxes += taxes.length;
  counts.repartitionLines += taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0);
  counts.fiscalPositionLinks += taxes.reduce(
    (sum, tax) => sum + tax.fiscalPositionXmlids.length,
    0,
  );
  counts.originalTaxLinks += taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0);
  counts.childrenTaxLinks += taxes.reduce((sum, tax) => sum + tax.childrenTaxXmlids.length, 0);
  charts[chart.code] = {
    templateCode: chart.code,
    parentTemplate: chart.parentTemplate,
    taxGroups,
    fiscalPositions,
    taxes,
  };
}
counts.tagNames = allTagNames.size;

const expected: Record<keyof typeof counts, number> = {
  charts: 2,
  taxGroups: 8,
  fiscalPositions: 4,
  taxes: 20,
  repartitionLines: 64,
  tagNames: 9,
  fiscalPositionLinks: 20,
  originalTaxLinks: 4,
  childrenTaxLinks: 8,
};
const drift = (Object.keys(expected) as (keyof typeof counts)[]).filter(
  (key) => counts[key] !== expected[key],
);
if (drift.length > 0) {
  const detail = Object.fromEntries(
    drift.map((key) => [key, { got: counts[key], expected: expected[key] }]),
  );
  throw new Error(`count drift: ${JSON.stringify(detail)}`);
}

const bundle = {
  provenance: {
    module: 'l10n_cg',
    odooCommit: '67611077d3ee',
    sources: CHARTS.flatMap((chart) => [chart.tax, chart.group, chart.position]),
    externalAccountModule: 'l10n_syscohada',
    externalAccountRefs: [...allAccountRefs].sort(),
  },
  counts,
  tagNames: [...allTagNames].sort(),
  charts,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(
  `wrote ${outFile}\n${JSON.stringify({ counts, tags: [...allTagNames].sort(), accountRefs: [...allAccountRefs].sort() }, null, 2)}\n`,
);
