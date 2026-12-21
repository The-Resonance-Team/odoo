/**
 * One-off generator for the Niger (l10n_ne) chart data bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ne template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ADDONS=/path/to/odoo-old/addons bun run packages/addon-l10n-ne/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ne/data/template/account.tax.group-ne.csv
 *   addons/l10n_ne/data/template/account.tax.group-ne_syscebnl.csv
 *   addons/l10n_ne/data/template/account.fiscal.position-ne.csv
 *   addons/l10n_ne/data/template/account.fiscal.position-ne_syscebnl.csv
 *   addons/l10n_ne/data/template/account.tax-ne.csv
 *   addons/l10n_ne/data/template/account.tax-ne_syscebnl.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): empty values are
 * skipped by the CSV loader, so an absent amount_type keeps Odoo's 'percent'
 * default, an absent factor_percent keeps 100, and continuation rows (empty
 * id) extend the last tax's repartition lines.
 *
 * account.account is NOT read: _get_ne_account_account parses
 * account.account-ne.csv from l10n_syscohada (template_ne.py:28-30), and
 * l10n_syscohada is not ported.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const addonsRoot = process.env.ODOO_OLD_ADDONS ?? resolve(repoRoot, '../odoo-old/addons');
const l10nDir = resolve(addonsRoot, 'l10n_ne');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const CHARTS = ['ne', 'ne_syscebnl'] as const;

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** Mirrors the row/continuation handling of _parse_csv for one CSV. */
function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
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

function taxRows(xmlid: string, row: ParsedTax) {
  const top = row.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@fr'] ?? ''),
    description:
      top['description'] || top['description@fr']
        ? translated(top['description'] ?? '', top['description@fr'] ?? '')
        : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    // Exact CSV decimal text; Odoo's Float field keeps 19.0 as written.
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: row.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
}

type TaxBundleRow = ReturnType<typeof taxRows>;

const charts: Record<string, unknown> = {};
const allTagNames = new Set<string>();
const counts: Record<string, number> = {};
const expected: Record<string, number> = {
  taxGroups: 2,
  fiscalPositions: 2,
  taxes: 10,
  repartitionLines: 46,
};

const chartInputs = await Promise.all(
  CHARTS.map(async (chart) => ({
    chart,
    groupRows: await readCsv(`data/template/account.tax.group-${chart}.csv`),
    fpRows: await readCsv(`data/template/account.fiscal.position-${chart}.csv`),
    taxRows: await readCsv(`data/template/account.tax-${chart}.csv`),
  })),
);

for (const { chart, groupRows, fpRows, taxRows: rawTaxRows } of chartInputs) {
  const parsedTaxes = parseTaxCsv(rawTaxRows);

  const taxGroups = groupRows.map((r) => ({
    xmlid: r['id'] as string,
    name: translated(r['name'] ?? '', r['name@fr'] ?? ''),
  }));

  const fiscalPositions = fpRows.map((r) => ({
    xmlid: r['id'] as string,
    // The CSV sets sequence explicitly (1 and 3); the Integer default is 0.
    sequence: Number(r['sequence'] ?? '0'),
    name: translated(r['name'] ?? '', r['name@fr'] ?? ''),
    autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
    vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
    countryCode: countryCodeOf(r['country_id'] ?? ''),
    countryGroupXmlid: r['country_group_id'] || null,
  }));

  const taxes: TaxBundleRow[] = [...parsedTaxes.entries()].map(([xmlid, row]) =>
    taxRows(xmlid, row),
  );

  for (const row of taxes) {
    for (const line of row.repartitionLines) {
      for (const tag of line.tagNames) allTagNames.add(tag);
    }
  }

  const knownGroups = new Set(taxGroups.map((g) => g.xmlid));
  const knownPositions = new Set(fiscalPositions.map((f) => f.xmlid));
  const knownTaxes = new Set(taxes.map((t) => t.xmlid));
  for (const tax of taxes) {
    if (tax.taxGroupXmlid && !knownGroups.has(tax.taxGroupXmlid)) {
      throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
    }
    for (const fp of tax.fiscalPositionXmlids) {
      if (!knownPositions.has(fp)) {
        throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
      }
    }
    for (const original of tax.originalTaxXmlids) {
      if (!knownTaxes.has(original)) {
        throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
      }
    }
  }
  if (knownTaxes.size !== taxes.length) throw new Error(`duplicate tax xmlid in ${chart}`);

  const repartitionLines = taxes.reduce((n, t) => n + t.repartitionLines.length, 0);
  const chartCounts = {
    taxGroups: taxGroups.length,
    fiscalPositions: fiscalPositions.length,
    taxes: taxes.length,
    repartitionLines,
  };
  for (const [key, value] of Object.entries(chartCounts)) {
    if (value !== expected[key]) {
      throw new Error(`count drift in ${chart}: ${key} = ${value}, expected ${expected[key]}`);
    }
    counts[key] = (counts[key] ?? 0) + value;
  }

  charts[chart] = { taxGroups, fiscalPositions, taxes };
}

if (allTagNames.size !== 11) {
  throw new Error(`tag drift: ${allTagNames.size} distinct tag names, expected 11`);
}

const bundle = {
  provenance: {
    module: 'l10n_ne',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax.group-ne.csv',
      'data/template/account.tax.group-ne_syscebnl.csv',
      'data/template/account.fiscal.position-ne.csv',
      'data/template/account.fiscal.position-ne_syscebnl.csv',
      'data/template/account.tax-ne.csv',
      'data/template/account.tax-ne_syscebnl.csv',
    ],
  },
  counts: { ...counts, tagNames: allTagNames.size },
  tagNames: [...allTagNames].sort(),
  charts,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(bundle.counts, null, 2)}\n`);
