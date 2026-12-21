/**
 * One-off generator for the Algeria (l10n_dz) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_dz template sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   L10N_DZ_DIR=/path/to/odoo-old/addons/l10n_dz bun run packages/addon-l10n-dz/generate/bundle.ts
 *
 * L10N_DZ_DIR defaults to `<repo>/../odoo-old/addons/l10n_dz`.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_dz/data/template/account.account-dz.csv
 *   addons/l10n_dz/data/template/account.tax-dz.csv
 *   addons/l10n_dz/data/template/account.tax.group-dz.csv
 *   addons/l10n_dz/data/template/account.fiscal.position-dz.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400):
 * - only a row with an `id` sets top-level fields;
 * - a `/` path field appends one o2m entry per row (create_added is per row);
 * - char fields are stripped, translations (`@` keys) are not;
 * - boolean/int/float cells go through ast.literal_eval, other cells stay text.
 * Tag names in a repartition line split on TAX_TAG_DELIMITER '||'
 * (chart_template.py:33, :1344).
 *
 * The generator asserts every expected count and every reference target, so it
 * fails loudly on drift. lib/bundle.json is committed; this script is never run
 * at build or test time.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = process.env.L10N_DZ_DIR ?? resolve(repoRoot, '../odoo-old/addons/l10n_dz');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const TAX_TAG_DELIMITER = '||';

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

/** Odoo CSV booleans are Python literals; '' means "not set" (null). */
function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.dz' -> 'DZ' (res.country.code); '' -> null. */
function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** Odoo keeps a translation cell verbatim; the en_US source is a stripped char. */
function translated(source: string, french: string): { en_US?: string; fr_FR?: string } {
  const out: { en_US?: string; fr_FR?: string } = {};
  if (source) out.en_US = source;
  if (french) out.fr_FR = french;
  return out;
}

function splitList(value: string, separator: string): string[] {
  if (!value) return [];
  return value
    .split(separator)
    .filter((part) => part !== '')
    .map((part) => part.trim());
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** _parse_csv for account.tax: id rows carry the header, every row a repartition line. */
function parseTaxCsv(rows: readonly Record<string, string>[]): Map<string, ParsedTax> {
  const parsed = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!parsed.has(lastId)) parsed.set(lastId, { top: {}, repartition: [] });
      const record = parsed.get(lastId) as ParsedTax;
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        record.top[key] = key.includes('@') ? value : value.trim();
      }
    }
    const record = parsed.get(lastId);
    if (!record) continue;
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
      line[field] = field.includes('@') ? value : value.trim();
    }
  }
  return parsed;
}

const accountRows = await readCsv('data/template/account.account-dz.csv');
const taxRows = await readCsv('data/template/account.tax-dz.csv');
const groupRows = await readCsv('data/template/account.tax.group-dz.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-dz.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
  code: (row['code'] ?? '').trim(),
  accountType: row['account_type'] ?? '',
  tagXmlids: splitList(row['tag_ids'] ?? '', ','),
  reconcile: boolOf(row['reconcile'] ?? ''),
}));

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? '') ?? 'DZ',
}));

const fiscalPositions = fpRows.map((row) => ({
  xmlid: row['id'] as string,
  sequence: Number(row['sequence'] ?? '0'),
  name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
  autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(row['country_id'] ?? ''),
  countryGroupXmlid: row['country_group_id'] || null,
}));

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid);
  if (!record) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = record.top;
  return {
    xmlid,
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    name: translated(top['name'] ?? '', top['name@fr'] ?? ''),
    description:
      top['description'] || top['description@fr']
        ? translated(top['description'] ?? '', top['description@fr'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@fr']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@fr'] ?? '')
        : null,
    /** Exact CSV decimal text; null when the cell is empty (Odoo default 0.0). */
    amount: top['amount'] || null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    /** Empty cell means the Odoo field default (true). */
    active: boolOf(top['active'] ?? '') ?? true,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    /** Taxes this one replaces (original_tax_ids; dest = this tax, src = listed). */
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: record.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      /** Exact CSV decimal text; Odoo default 100 when the cell is empty. */
      factorPercent: line['factor_percent'] || '100',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const tagNames: string[] = [];
const seenTags = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const tag of line.tagNames) {
      if (!seenTags.has(tag)) {
        seenTags.add(tag);
        tagNames.push(tag);
      }
    }
  }
}

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  tagNames: tagNames.length,
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  alternativeLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
};

// Audited source counts (see docs/diff/l10n-dz.md): 295 CSV lines - header;
// 169 tax CSV lines = 42 taxes + 126 repartition continuations.
const expected: Record<keyof typeof counts, number> = {
  accountRows: 294,
  taxGroups: 3,
  fiscalPositions: 4,
  taxes: 42,
  percentTaxes: 42,
  groupTaxes: 0,
  repartitionLines: 168,
  tagNames: 56,
  fiscalPositionLinks: 101,
  alternativeLinks: 21,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every reference must resolve inside the bundle.
const knownTaxes = new Set(taxXmlids);
const knownGroups = new Set(taxGroups.map((group) => group.xmlid));
const knownPositions = new Set(fiscalPositions.map((position) => position.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroups.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxes.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!knownPositions.has(position)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_dz',
    template: 'dz',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-dz.csv',
      'data/template/account.tax-dz.csv',
      'data/template/account.tax.group-dz.csv',
      'data/template/account.fiscal.position-dz.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
