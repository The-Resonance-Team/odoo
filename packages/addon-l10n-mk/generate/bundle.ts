/**
 * One-off generator for the North Macedonia (l10n_mk) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_mk template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-mk/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_mk/data/template/account.account-mk.csv (432 rows)
 *   addons/l10n_mk/data/template/account.tax.group-mk.csv (4 rows)
 *   addons/l10n_mk/data/template/account.tax-mk.csv (8 taxes, 36 repartition lines)
 *   addons/l10n_mk/data/template/account.fiscal.position-mk.csv (2 positions,
 *     11 account mappings)
 *
 * The output is plain JSON.stringify; run `bun fmt` on lib/bundle.json after
 * regenerating (the repo formatter collapses short arrays).
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one one2many entry each. Empty values are skipped. Tax tags split on
 * TAX_TAG_DELIMITER '||' (:33, :1344).
 *
 * The generator asserts every expected count and reference and fails loudly on
 * drift. Set ODOO_OLD when the pinned checkout is not next to the repository
 * root.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env['ODOO_OLD'] ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_mk');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');
const TAX_TAG_DELIMITER = '||';

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  return (parts[parts.length - 1] ?? '').toUpperCase() || null;
}

function translated(
  base: string,
  mk: string,
  ru = '',
): { en_US?: string; mk?: string; ru?: string } {
  const out: { en_US?: string; mk?: string; ru?: string } = {};
  if (base) out.en_US = base;
  if (mk) out.mk = mk;
  if (ru) out.ru = ru;
  return out;
}

function splitList(value: string, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

interface ParsedRow {
  top: Record<string, string>;
  children: Record<string, string>[];
}

/** _parse_csv: a row with an id starts a record; later rows append one2many entries. */
function parseRows(rows: Record<string, string>[]): Map<string, ParsedRow> {
  const out = new Map<string, ParsedRow>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!out.has(lastId)) out.set(lastId, { top: {}, children: [] });
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        (out.get(lastId) as ParsedRow).top[key] = value;
      }
    }
    const record = lastId ? out.get(lastId) : undefined;
    if (!record) continue;
    const created = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const prefix = key.slice(0, slash);
      if (!created.has(prefix)) {
        created.add(prefix);
        record.children.push({});
      }
      record.children[record.children.length - 1]![key.slice(slash + 1)] = value;
    }
  }
  return out;
}

const accountRows = await readCsv('data/template/account.account-mk.csv');
const groupRows = await readCsv('data/template/account.tax.group-mk.csv');
const taxRows = await readCsv('data/template/account.tax-mk.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-mk.csv');

for (const row of accountRows) {
  for (const column of ['asset_model_ids', 'tax_ids', 'description']) {
    if (row[column]) throw new Error(`unexpected account.${column}: ${row['id']} = ${row[column]}`);
  }
}

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  code: r['code'] as string,
  name: translated(r['name'] ?? '', r['name@mk'] ?? ''),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@mk'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const parsedTaxes = parseRows(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid) as ParsedRow;
  const top = record.top;
  return {
    xmlid,
    sequence: Number(top['sequence'] ?? '0'),
    description: translated(top['description'] ?? '', top['description@mk'] ?? ''),
    invoiceLabel: translated(top['invoice_label'] ?? '', top['invoice_label@mk'] ?? ''),
    name: translated(top['name'] ?? '', top['name@mk'] ?? ''),
    amount: top['amount'] || null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    active: boolOf(top['active'] ?? '') ?? true,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: record.children.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      factorPercent: line['factor_percent'] || null,
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const parsedFps = parseRows(fpRows);
const fpXmlids = fpRows.filter((r) => r['id']).map((r) => r['id'] as string);
const fiscalPositions = fpXmlids.map((xmlid) => {
  const record = parsedFps.get(xmlid) as ParsedRow;
  const top = record.top;
  return {
    xmlid,
    sequence: Number(top['sequence'] ?? '0'),
    name: translated(top['name'] ?? '', top['name@mk'] ?? '', top['name@ru'] ?? ''),
    autoApply: boolOf(top['auto_apply'] ?? '') ?? false,
    countryCode: countryCodeOf(top['country_id'] ?? ''),
    accountMappings: record.children.map((line) => ({
      sourceXmlid: line['account_src_id'] ?? '',
      destXmlid: line['account_dest_id'] ?? '',
    })),
  };
});

const tagNames: string[] = [];
const seenTags = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (!seenTags.has(name)) {
        seenTags.add(name);
        tagNames.push(name);
      }
    }
  }
}

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountMappings: fiscalPositions.reduce(
    (sum, f) => sum + f.accountMappings.length,
    0,
  ),
  taxFiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  taxAlternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 432,
  taxGroups: 4,
  taxes: 8,
  repartitionLines: 36,
  tagNames: 19,
  fiscalPositions: 2,
  fiscalPositionAccountMappings: 11,
  taxFiscalPositionLinks: 8,
  taxAlternativeLinks: 0,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const fpXmlidsSet = new Set(fiscalPositions.map((f) => f.xmlid));
const taxXmlidSet = new Set(taxXmlids);
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlidsSet.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const alt of tax.originalTaxXmlids) {
    if (!taxXmlidSet.has(alt)) throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const fp of fiscalPositions) {
  for (const mapping of fp.accountMappings) {
    for (const xmlid of [mapping.sourceXmlid, mapping.destXmlid]) {
      if (!accountXmlids.has(xmlid)) {
        throw new Error(`dangling fiscal position account: ${fp.xmlid} -> ${xmlid}`);
      }
    }
  }
}

const bundle = { accounts, taxGroups, taxes, fiscalPositions, tagNames };
await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
