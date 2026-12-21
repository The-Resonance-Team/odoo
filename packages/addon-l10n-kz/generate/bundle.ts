/**
 * One-off generator for the Kazakhstan (l10n_kz) chart/tax deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_kz template sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-kz/generate/bundle.ts
 *
 * Provenance (odoo-old @ main checkout):
 *   addons/l10n_kz/data/template/account.account-kz.csv
 *   addons/l10n_kz/data/template/account.tax.group-kz.csv
 *   addons/l10n_kz/data/template/account.fiscal.position-kz.csv
 *   addons/l10n_kz/data/template/account.tax-kz.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an id
 * starts a record; following rows without an id are continuations that append
 * one repartition_line_ids entry each. Empty values are skipped, char values
 * are taken verbatim, and tax tags split on TAX_TAG_DELIMITER '||'
 * (:33, :1344).
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
// Default layout has odoo-old next to the repository; L10N_KZ_ODOO_DIR points
// at the pinned checkout elsewhere (for example inside another worktree).
const l10nDir = process.env['L10N_KZ_ODOO_DIR'] ?? resolve(repoRoot, '../odoo-old/addons/l10n_kz');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const TAX_TAG_DELIMITER = '||';

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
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

const [accountRows, groupRows, fpRows, taxRows] = await Promise.all([
  readCsv('data/template/account.account-kz.csv'),
  readCsv('data/template/account.tax.group-kz.csv'),
  readCsv('data/template/account.fiscal.position-kz.csv'),
  readCsv('data/template/account.tax-kz.csv'),
]);

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@ru'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  tagNames: splitList(r['tag_ids'] ?? '', ','),
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@ru'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@ru'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@ru'] ?? ''),
    description: translated(top['description'] ?? '', top['description@ru'] ?? ''),
    invoiceLabel: top['invoice_label'] ?? '',
    amount: top['amount'] ?? '',
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    taxGroupXmlid: top['tax_group_id'] || null,
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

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

// --- Self-verification: fail loudly on drift from the audited source ---
const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  accountTagLinks: accounts.reduce((sum, a) => sum + a.tagNames.length, 0),
};
const expected: Record<keyof typeof counts, number> = {
  accounts: 280,
  taxGroups: 4,
  fiscalPositions: 3,
  taxes: 24,
  repartitionLines: 96,
  tagNames: 15,
  fiscalPositionLinks: 24,
  originalTaxLinks: 4,
  accountTagLinks: 0,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownTax = new Set(taxXmlids);
const knownGroup = new Set(taxGroups.map((g) => g.xmlid));
const knownFp = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccount = new Set(accounts.map((a) => a.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroup.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFp.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTax.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccount.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const group of taxGroups) {
  if (group.countryCode !== 'KZ') throw new Error(`tax group ${group.xmlid} is not KZ`);
}

const bundle = {
  provenance: {
    module: 'l10n_kz',
    template: 'kz',
    sources: [
      'data/template/account.account-kz.csv',
      'data/template/account.tax.group-kz.csv',
      'data/template/account.fiscal.position-kz.csv',
      'data/template/account.tax-kz.csv',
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
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(bundle.counts, null, 2)}\n`);
