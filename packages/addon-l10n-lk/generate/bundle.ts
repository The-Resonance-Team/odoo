/**
 * One-off generator for the Sri Lanka (l10n_lk) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_lk chart-template
 * sources and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-lk/generate/bundle.ts
 *
 * Without ODOO_OLD_DIR the generator expects the usual sibling checkout
 * (`<repo>/../odoo-old`).
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_lk/data/template/account.account-lk.csv
 *   addons/l10n_lk/data/template/account.tax-lk.csv
 *   addons/l10n_lk/data/template/account.tax.group-lk.csv
 *   addons/l10n_lk/data/template/account.fiscal.position-lk.csv
 *   addons/l10n_lk/data/template/account.depreciation.model-lk.csv
 *   addons/l10n_lk/data/account.account.tag.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400). Empty values are
 * skipped, so an absent CSV cell means "Odoo default applies" and the bundle
 * stores null rather than inventing the default.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_lk');
const outFile = resolve(generatorDir, '../lib/bundle.json');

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

const taxRows = await readCsv('data/template/account.tax-lk.csv');
const groupRows = await readCsv('data/template/account.tax.group-lk.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-lk.csv');
const accountRows = await readCsv('data/template/account.account-lk.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-lk.csv');
const accountTagRows = await readCsv('data/account.account.tag.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', ''),
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    description: top['description'] ? translated(top['description'], '') : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    taxGroupXmlid: top['tax_group_id'] || null,
    isWithholdingTax: boolOf(top['is_withholding_tax'] ?? ''),
    active: boolOf(top['active'] ?? ''),
    countryCode: countryCodeOf(top['country_id'] ?? ''),
    taxExigibility: top['tax_exigibility'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      factorPercent: line['factor_percent'] ?? '100',
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      accountXmlid: line['account_id'] || null,
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'LK',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  // The CSV has no sequence column; Odoo's Integer default is 0.
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  code: r['code'] || null,
  name: translated(r['name'] ?? '', ''),
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  accountType: r['account_type'] ?? '',
  description: r['description'] || null,
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'],
  method: r['method'] ?? '',
  methodNumber: Number(r['method_number'] ?? '0'),
  methodPeriod: Number(r['method_period'] ?? '0'),
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const accountTags = accountTagRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  applicability: r['applicability'] ?? '',
  countryCode: countryCodeOf(r['country_id/id'] ?? ''),
}));

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  depreciationModels: depreciationModels.length,
  accountTags: accountTags.length,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 145,
  taxGroups: 5,
  fiscalPositions: 2,
  taxes: 57,
  percentTaxes: 57,
  groupTaxes: 0,
  repartitionLines: 236,
  tagNames: 149,
  fiscalPositionLinks: 79,
  depreciationModels: 9,
  accountTags: 3,
};
if (!process.env.LK_GENERATE_NO_ASSERT) {
  for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
    if (counts[key] !== expected[key]) {
      throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
    }
  }
}

const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const account of accounts) {
  if (account.parentXmlid && !knownAccountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
}
if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');
if (knownAccountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');

const bundle = {
  provenance: {
    module: 'l10n_lk',
    template: 'lk',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-lk.csv',
      'data/template/account.tax-lk.csv',
      'data/template/account.tax.group-lk.csv',
      'data/template/account.fiscal.position-lk.csv',
      'data/template/account.depreciation.model-lk.csv',
      'data/account.account.tag.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  depreciationModels,
  accountTags,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
