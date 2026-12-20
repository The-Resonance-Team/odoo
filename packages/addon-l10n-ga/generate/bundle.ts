/**
 * One-off generator for the Gabon (l10n_ga) tax deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_ga chart-template CSVs and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-ga/generate/bundle.ts [odoo-root]
 *
 * odoo-root defaults to ../odoo-old next to this checkout.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ga/data/template/account.tax-ga.csv
 *   addons/l10n_ga/data/template/account.tax.group-ga.csv
 *   addons/l10n_ga/data/template/account.fiscal.position-ga.csv
 *   addons/l10n_ga/data/template/account.tax-ga_syscebnl.csv
 *   addons/l10n_ga/data/template/account.tax.group-ga_syscebnl.csv
 *   addons/l10n_ga/data/template/account.fiscal.position-ga_syscebnl.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, a row without an id continues the previous record, and each
 * repartition_line_ids/... path opens one repartition line. Odoo defaults are
 * kept explicit: amount_type '' means 'percent', a missing active means true,
 * a missing factor_percent means '100'.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import type { GaChartName } from '../lib/types';
import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.argv[2] ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_ga');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const parsed = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!parsed.has(lastId)) parsed.set(lastId, { top: {}, repartition: [] });
      const record = parsed.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const record = parsed.get(lastId);
    if (!record) continue;
    let openPath = '';
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (path !== openPath) {
        openPath = path;
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[field] = value;
    }
  }
  return parsed;
}

interface ChartSpec {
  readonly name: GaChartName;
  readonly taxCsv: string;
  readonly groupCsv: string;
  readonly positionCsv: string;
}

const CHART_SPECS: readonly ChartSpec[] = [
  {
    name: 'ga',
    taxCsv: 'data/template/account.tax-ga.csv',
    groupCsv: 'data/template/account.tax.group-ga.csv',
    positionCsv: 'data/template/account.fiscal.position-ga.csv',
  },
  {
    name: 'ga_syscebnl',
    taxCsv: 'data/template/account.tax-ga_syscebnl.csv',
    groupCsv: 'data/template/account.tax.group-ga_syscebnl.csv',
    positionCsv: 'data/template/account.fiscal.position-ga_syscebnl.csv',
  },
];

const charts = await Promise.all(
  CHART_SPECS.map(async (spec) => {
    const [groupRows, positionRows, taxRows] = await Promise.all([
      readCsv(spec.groupCsv),
      readCsv(spec.positionCsv),
      readCsv(spec.taxCsv),
    ]);
    const parsedTaxes = parseTaxCsv(taxRows);
    const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

    const taxGroups = groupRows.map((row) => ({
      xmlid: row['id'] as string,
      // The CSV has no country column: the group belongs to the GA company.
      countryCode: countryCodeOf(row['country_id'] ?? '') ?? 'GA',
      name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
    }));

    const fiscalPositions = positionRows.map((row) => ({
      xmlid: row['id'] as string,
      // The CSV always sets sequence here; Odoo's Integer default is 0.
      sequence: Number(row['sequence'] ?? '0'),
      name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
      autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
      vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
      active: boolOf(row['active'] ?? '') ?? true,
      countryCode: countryCodeOf(row['country_id'] ?? ''),
      countryGroupXmlid: row['country_group_id'] || null,
    }));

    const taxes = taxXmlids.map((xmlid) => {
      const record = parsedTaxes.get(xmlid);
      if (!record) throw new Error(`missing parsed record for ${xmlid}`);
      const top = record.top;
      return {
        xmlid,
        name: translated(top['name'] ?? '', top['name@fr'] ?? ''),
        description: top['description']
          ? translated(top['description'], top['description@fr'] ?? '')
          : null,
        invoiceLabel: top['invoice_label']
          ? translated(top['invoice_label'], top['invoice_label@fr'] ?? '')
          : null,
        // Empty means "not set": Odoo keeps active true, amount 0 and
        // amount_type 'percent'.
        active: boolOf(top['active'] ?? ''),
        amount: top['amount'] || null,
        amountType: top['amount_type'] || 'percent',
        typeTaxUse: top['type_tax_use'] ?? '',
        taxGroupXmlid: top['tax_group_id'] || null,
        childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
        originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
        fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
        repartitionLines: record.repartition.map((line) => ({
          repartitionType: line['repartition_type'] ?? '',
          documentType: line['document_type'] ?? '',
          factorPercent: line['factor_percent'] ?? '100',
          useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
          tagNames: splitList(line['tag_ids'] ?? '', '||'),
          accountXmlid: line['account_id'] || null,
        })),
      };
    });

    const counts = {
      taxGroups: taxGroups.length,
      fiscalPositions: fiscalPositions.length,
      taxes: taxes.length,
      groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
      percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
      repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
      tagNames: taxes.reduce(
        (sum, tax) => sum + tax.repartitionLines.reduce((n, line) => n + line.tagNames.length, 0),
        0,
      ),
      fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
      childTaxLinks: taxes.reduce((sum, tax) => sum + tax.childrenTaxXmlids.length, 0),
      originalTaxLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
    };

    // Cross references must resolve inside the chart.
    const knownTaxXmlids = new Set(taxXmlids);
    const knownGroupXmlids = new Set(taxGroups.map((group) => group.xmlid));
    const knownPositionXmlids = new Set(fiscalPositions.map((position) => position.xmlid));
    for (const tax of taxes) {
      if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
        throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
      }
      for (const child of tax.childrenTaxXmlids) {
        if (!knownTaxXmlids.has(child))
          throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
      }
      for (const original of tax.originalTaxXmlids) {
        if (!knownTaxXmlids.has(original))
          throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
      }
      for (const position of tax.fiscalPositionXmlids) {
        if (!knownPositionXmlids.has(position)) {
          throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
        }
      }
    }
    if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');

    const expected = {
      taxGroups: 8,
      fiscalPositions: 2,
      taxes: 23,
      groupTaxes: 7,
      percentTaxes: 16,
      repartitionLines: 70,
      tagNames: 49,
      fiscalPositionLinks: 23,
      childTaxLinks: 14,
      originalTaxLinks: 6,
    };
    for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
      if (counts[key] !== expected[key]) {
        throw new Error(
          `count drift for ${spec.name}: ${key} = ${counts[key]}, expected ${expected[key]}`,
        );
      }
    }

    return { name: spec.name, counts, taxGroups, fiscalPositions, taxes };
  }),
);

const bundle = {
  provenance: {
    module: 'l10n_ga',
    odooCommit: '67611077d3ee',
    sources: CHART_SPECS.flatMap((spec) => [spec.taxCsv, spec.groupCsv, spec.positionCsv]),
  },
  charts,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
// Keep the committed JSON byte-stable under the repo formatter.
Bun.spawnSync({ cmd: ['bun', 'fmt', outFile] });
process.stdout.write(
  `wrote ${outFile}\n${JSON.stringify(
    charts.map((chart) => ({ name: chart.name, counts: chart.counts })),
    null,
    2,
  )}\n`,
);
