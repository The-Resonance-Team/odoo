/**
 * One-off generator for the Latvia (l10n_lv) chart bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_lv template sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-lv/generate/bundle.ts <odoo-old root>
 *
 * Then run `bun fmt packages/addon-l10n-lv` for the repository formatter.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_lv/data/template/account.account-lv.csv
 *   addons/l10n_lv/data/template/account.tax.group-lv.csv
 *   addons/l10n_lv/data/template/account.tax-lv.csv
 *   addons/l10n_lv/data/template/account.fiscal.position-lv.csv
 *   addons/l10n_lv/data/account.account.tag.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, a row with no id continues the previous record, and every
 * repartition_line_ids/* group of columns is one repartition line. Tax
 * tag ids are names, split on TAX_TAG_DELIMITER '||'
 * (chart_template.py:33, :1343-1344), not xmlids.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const odooRoot = process.argv[2];
if (!odooRoot) {
  throw new Error('usage: bun run packages/addon-l10n-lv/generate/bundle.ts <odoo-old root>');
}
const moduleDir = resolve(odooRoot, 'addons/l10n_lv');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(moduleDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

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

/** Odoo's tag mapper normalization (chart_template.py:1308-1311). */
function tagNameOf(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

const taxRows = await readCsv('data/template/account.tax-lv.csv');
const groupRows = await readCsv('data/template/account.tax.group-lv.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-lv.csv');
const accountRows = await readCsv('data/template/account.account-lv.csv');
const tagRows = await readCsv('data/account.account.tag.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

for (const row of accountRows) {
  if (row['tag_ids']) throw new Error(`unexpected account tag_ids on ${row['id']}`);
}

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', ''),
    description: translated(top['description'] ?? '', top['description@lv'] ?? ''),
    invoiceLegalNotes: top['invoice_legal_notes'] || null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    includeBaseAmount: false,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||').map(tagNameOf),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@lv'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'LV',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@lv'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@lv'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

const tags = tagRows.map((r) => ({
  xmlid: r['id'],
  name: r['name'] ?? '',
  applicability: r['applicability'] ?? '',
  countryCode: countryCodeOf(r['country_id/id'] ?? '') ?? 'LV',
}));

const repartitionLines = taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0);
const tagNameLinks = taxes.reduce(
  (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
  0,
);
const distinctTagNames = new Set(
  taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames)),
);

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  tags: tags.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines,
  tagNameLinks,
  distinctTagNames: distinctTagNames.size,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 244,
  taxGroups: 5,
  fiscalPositions: 4,
  tags: 32,
  taxes: 30,
  percentTaxes: 30,
  groupTaxes: 0,
  repartitionLines: 142,
  tagNameLinks: 184,
  distinctTagNames: 31,
  fiscalPositionLinks: 47,
  originalTaxLinks: 26,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (expected[key] !== 0 && counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownTaxXmlids = new Set(taxXmlids);
if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
    }
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_lv',
    template: 'lv',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-lv.csv',
      'data/template/account.tax.group-lv.csv',
      'data/template/account.tax-lv.csv',
      'data/template/account.fiscal.position-lv.csv',
      'data/account.account.tag.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  tags,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
