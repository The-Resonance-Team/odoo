/**
 * One-off generator for the Equatorial Guinea (l10n_gq) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_gq template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-gq/generate/bundle.ts
 *
 * ODOO_OLD_DIR overrides the default odoo-old location (sibling of the repo
 * root) when the reference checkout lives elsewhere.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_gq/data/template/account.tax-gq.csv
 *   addons/l10n_gq/data/template/account.tax.group-gq.csv
 *   addons/l10n_gq/data/template/account.fiscal.position-gq.csv
 *   addons/l10n_gq/data/template/account.tax-gq_syscebnl.csv
 *   addons/l10n_gq/data/template/account.tax.group-gq_syscebnl.csv
 *   addons/l10n_gq/data/template/account.fiscal.position-gq_syscebnl.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1401): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each. Empty values are skipped.
 * An empty amount_type is the Odoo field default 'percent'
 * (addons/account/models/account_tax.py:75), and an empty factor_percent is
 * the repartition default 100.
 *
 * account.tax.group.country_id is not a CSV column: it is computed from the
 * company's fiscal country (account_tax.py:48-51), which the GQ chart sets to
 * base.gq (models/template_gq.py:21), so every group is recorded as GQ.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOldDir = process.env['ODOO_OLD_DIR'] ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOldDir, 'addons/l10n_gq');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const TEMPLATE_CODES = ['gq', 'gq_syscebnl'] as const;
const TAX_TAG_DELIMITER = '||';

interface Translated {
  en_US?: string;
  fr_FR?: string;
  es_ES?: string;
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

function translated(row: Record<string, string>, field: string): Translated {
  const out: Translated = {};
  if (row[field]) out.en_US = row[field];
  if (row[`${field}@fr`]) out.fr_FR = row[`${field}@fr`];
  if (row[`${field}@es`]) out.es_ES = row[`${field}@es`];
  return out;
}

function splitList(value: string, separator: string): string[] {
  if (!value) return [];
  return value.split(separator).filter((part) => part !== '');
}

function boolOf(value: string): boolean {
  return value === 'True' || value === '1';
}

function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  return (parts[parts.length - 1] ?? '').toUpperCase() || null;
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
      const record = parsed.get(lastId) as ParsedTax;
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        record.top[key] = value;
      }
    }
    if (!lastId) continue;
    const record = parsed.get(lastId) as ParsedTax;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1] as Record<string, string>;
      line[field] = value;
    }
  }
  return parsed;
}

interface TemplateBundle {
  taxGroups: unknown[];
  fiscalPositions: unknown[];
  taxes: unknown[];
  tagNames: string[];
}

const EXPECTED = {
  taxGroups: 4,
  fiscalPositions: 2,
  taxes: 10,
  repartitionLines: 40,
  tagNames: 12,
  fiscalPositionLinks: 10,
  alternativeLinks: 6,
} as const;

async function buildTemplate(code: (typeof TEMPLATE_CODES)[number]): Promise<TemplateBundle> {
  const taxRows = await readCsv(`data/template/account.tax-${code}.csv`);
  const groupRows = await readCsv(`data/template/account.tax.group-${code}.csv`);
  const positionRows = await readCsv(`data/template/account.fiscal.position-${code}.csv`);
  const parsedTaxes = parseTaxCsv(taxRows);
  const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

  const taxes = taxXmlids.map((xmlid) => {
    const record = parsedTaxes.get(xmlid) as ParsedTax;
    const top = record.top;
    return {
      xmlid,
      name: translated(top, 'name'),
      description:
        top['description'] || top['description@fr'] || top['description@es']
          ? translated(top, 'description')
          : null,
      invoiceLabel:
        top['invoice_label'] || top['invoice_label@fr'] || top['invoice_label@es']
          ? translated(top, 'invoice_label')
          : null,
      amount: top['amount'] ?? '0.0',
      amountType: top['amount_type'] || 'percent',
      typeTaxUse: top['type_tax_use'] ?? 'sale',
      taxGroupXmlid: top['tax_group_id'] || null,
      originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
      fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
      repartitionLines: record.repartition.map((line) => ({
        repartitionType: line['repartition_type'] ?? '',
        documentType: line['document_type'] ?? '',
        factorPercent: line['factor_percent'] ?? '100',
        tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
        accountXmlid: line['account_id'] || null,
      })),
    };
  });

  const taxGroups = groupRows.map((row) => ({
    xmlid: row['id'] as string,
    name: translated(row, 'name'),
    countryCode: 'GQ',
  }));

  const fiscalPositions = positionRows.map((row) => ({
    xmlid: row['id'] as string,
    sequence: Number(row['sequence'] ?? '0'),
    name: translated(row, 'name'),
    autoApply: boolOf(row['auto_apply'] ?? ''),
    vatRequired: boolOf(row['vat_required'] ?? ''),
    countryCode: countryCodeOf(row['country_id'] ?? ''),
  }));

  const tagNames: string[] = [];
  const seen = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      for (const name of line.tagNames) {
        if (seen.has(name)) continue;
        seen.add(name);
        tagNames.push(name);
      }
    }
  }

  const counts = {
    taxGroups: taxGroups.length,
    fiscalPositions: fiscalPositions.length,
    taxes: taxes.length,
    repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
    tagNames: tagNames.length,
    fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
    alternativeLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
  };
  for (const key of Object.keys(EXPECTED) as (keyof typeof EXPECTED)[]) {
    if (counts[key] !== EXPECTED[key]) {
      throw new Error(
        `count drift for ${code}: ${key} = ${counts[key]}, expected ${EXPECTED[key]}`,
      );
    }
  }

  const groupXmlids = new Set(taxGroups.map((group) => group.xmlid));
  const positionXmlids = new Set(fiscalPositions.map((position) => position.xmlid));
  const taxSet = new Set(taxXmlids);
  for (const tax of taxes) {
    if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
      throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
    }
    for (const position of tax.fiscalPositionXmlids) {
      if (!positionXmlids.has(position)) {
        throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
      }
    }
    for (const original of tax.originalTaxXmlids) {
      if (!taxSet.has(original)) {
        throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
      }
    }
  }

  return { taxGroups, fiscalPositions, taxes, tagNames };
}

const templates: Record<string, TemplateBundle> = Object.fromEntries(
  await Promise.all(TEMPLATE_CODES.map(async (code) => [code, await buildTemplate(code)] as const)),
);

const bundle = {
  provenance: {
    module: 'l10n_gq',
    odooCommit: '67611077d3ee',
    sources: TEMPLATE_CODES.flatMap((code) => [
      `data/template/account.tax-${code}.csv`,
      `data/template/account.tax.group-${code}.csv`,
      `data/template/account.fiscal.position-${code}.csv`,
    ]),
  },
  templates,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n`);
