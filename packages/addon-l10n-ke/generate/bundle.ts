/**
 * One-off generator for the Kenya (l10n_ke) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ke sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ke/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ke/data/template/account.account-ke.csv
 *   addons/l10n_ke/data/template/account.tax.group-ke.csv
 *   addons/l10n_ke/data/template/account.fiscal.position-ke.csv
 *   addons/l10n_ke/data/template/account.tax-ke.csv
 *   addons/l10n_ke/data/l10n_ke.item.code.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each. Empty values are skipped.
 * Tax tags split on TAX_TAG_DELIMITER '||' (:33, :1344).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ke');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

const TAX_TAG_DELIMITER = '||';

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

const taxRows = await readCsv('data/template/account.tax-ke.csv');
const groupRows = await readCsv('data/template/account.tax.group-ke.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-ke.csv');
const accountRows = await readCsv('data/template/account.account-ke.csv');
const itemCodeRows = await readCsv('data/l10n_ke.item.code.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', ''),
    description: top['description'] ? translated(top['description'], '') : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    active: boolOf(top['active'] ?? '') ?? true,
    taxGroupXmlid: top['tax_group_id'] || null,
    // The tax CSV writes the module-qualified l10n_ke.item_code_... because the
    // item codes load as regular data; the bundle keeps template-local ids.
    l10nKeItemCodeXmlid: (top['l10n_ke_item_code_id'] ?? '').replace(/^l10n_ke\./, '') || null,
    priceIncludeOverride: top['price_include_override'] || null,
    taxExigibility: top['tax_exigibility'] || null,
    cashBasisTransitionAccountXmlid: top['cash_basis_transition_account_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

const itemCodes = itemCodeRows.map((r) => ({
  xmlid: r['id'],
  code: r['code'] ?? '',
  description: r['description'] ?? '',
  taxRate: r['tax_rate'] || null,
}));

const tagNames: string[] = [];
const tagSeen = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (!tagSeen.has(name)) {
        tagSeen.add(name);
        tagNames.push(name);
      }
    }
  }
}

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  itemCodes: itemCodes.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 128,
  taxGroups: 5,
  fiscalPositions: 2,
  itemCodes: 343,
  taxes: 29,
  percentTaxes: 29,
  groupTaxes: 0,
  repartitionLines: 116,
  tagNames: 17,
  alternativeLinks: 4,
  fiscalPositionLinks: 11,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
const knownItemCodeXmlids = new Set(itemCodes.map((i) => i.xmlid));
for (const tax of taxes) {
  for (const alt of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(alt))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
  }
  if (tax.l10nKeItemCodeXmlid && !knownItemCodeXmlids.has(tax.l10nKeItemCodeXmlid)) {
    throw new Error(`dangling l10n_ke_item_code_id: ${tax.xmlid} -> ${tax.l10nKeItemCodeXmlid}`);
  }
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ke',
    template: 'ke',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-ke.csv',
      'data/template/account.tax.group-ke.csv',
      'data/template/account.fiscal.position-ke.csv',
      'data/template/account.tax-ke.csv',
      'data/l10n_ke.item.code.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  itemCodes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
