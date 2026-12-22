/**
 * One-off generator for the Oman (l10n_om) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_om template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_ROOT=/path/to/odoo-old bun run packages/addon-l10n-om/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_om/data/template/account.account-om.csv
 *   addons/l10n_om/data/template/account.tax.group-om.csv
 *   addons/l10n_om/data/template/account.tax-om.csv
 *   addons/l10n_om/data/template/account.fiscal.position-om.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, a row without an id continues the previous record's one2many, and
 * translation columns carry the language code after '@'. The generator asserts
 * every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './parse';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_ROOT ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_om');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(l10nDir, relPath)).text()));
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

const accountRows = await readCsv('data/template/account.account-om.csv');
const groupRows = await readCsv('data/template/account.tax.group-om.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-om.csv');
const taxRows = await readCsv('data/template/account.tax-om.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id']);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@ar'] ?? ''),
  code: r['code'] || null,
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@ar'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'OM',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  // The CSV always sets a sequence here; Odoo's Integer default is 0.
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@ar'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  active: boolOf(r['active'] ?? '') ?? true,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    sequence: Number(top['sequence'] ?? '1'),
    name: translated(top['name'] ?? ''),
    description: translated('', top['description@ar'] ?? ''),
    invoiceLabel: translated(top['invoice_label'] ?? ''),
    priceInclude: boolOf(top['price_include'] ?? ''),
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    priceIncludeOverride: top['price_include_override'] || null,
    isBaseAffected: boolOf(top['is_base_affected'] ?? ''),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const counts = {
  accountRows: accounts.length,
  accountGroups: accounts.filter((row) => row.active === false).length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  divisionTaxes: taxes.filter((tax) => tax.amountType === 'division').length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  tagEntries: taxes.reduce(
    (sum, tax) => sum + tax.repartitionLines.reduce((n, line) => n + line.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 172,
  accountGroups: 29,
  taxGroups: 4,
  fiscalPositions: 2,
  taxes: 13,
  percentTaxes: 12,
  divisionTaxes: 1,
  repartitionLines: 56,
  tagEntries: 48,
  fiscalPositionLinks: 12,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownGroupXmlids = new Set(taxGroups.map((group) => group.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((fp) => fp.xmlid));
const knownAccountXmlids = new Set(accounts.map((account) => account.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const account of accounts) {
  if (account.parentXmlid && !knownAccountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_om',
    template: 'om',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-om.csv',
      'data/template/account.tax.group-om.csv',
      'data/template/account.tax-om.csv',
      'data/template/account.fiscal.position-om.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
