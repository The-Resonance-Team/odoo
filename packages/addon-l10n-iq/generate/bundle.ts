/**
 * One-off generator for the Iraq (l10n_iq) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_iq sources and emits
 * lib/bundle.json. Run from the repository root with the l10n_iq directory:
 *
 *   bun run packages/addon-l10n-iq/generate/bundle.ts /path/to/odoo-old/addons/l10n_iq
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_iq/models/template_iq.py
 *   addons/l10n_iq/data/template/account.account-iq.csv
 *   addons/l10n_iq/data/template/account.tax-iq.csv
 *   addons/l10n_iq/data/template/account.tax.group-iq.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400). Empty values are
 * skipped. The IQ tax CSV has no amount_type column (Odoo default
 * 'percent'), no tag_ids, no children_tax_ids, no sequence and no active
 * column. Every expected count and every reference is asserted so source
 * drift fails loudly.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = resolve(process.argv[2] ?? resolve(repoRoot, '../odoo-old/addons/l10n_iq'));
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

/** _parse_csv: a row with an id starts a record; path columns append lines. */
function parseTaxCsv(rows: readonly Record<string, string>[]): Map<string, ParsedTax> {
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

const accountRows = await readCsv('data/template/account.account-iq.csv');
const taxRows = await readCsv('data/template/account.tax-iq.csv');
const groupRows = await readCsv('data/template/account.tax.group-iq.csv');
const templatePy = await readText('models/template_iq.py');

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r, 'name'),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r, 'name'),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'IQ',
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);
const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error('internal: missing parsed record for ' + xmlid);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top, 'name'),
    description: top['description'] ? translated(top, 'description') : null,
    invoiceLabel: top['invoice_label'] ? translated(top, 'invoice_label') : null,
    amount: top['amount'] ?? null,
    // No amount_type column: Odoo's default applies.
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    includeBaseAmount: false,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      // Odoo default when the CSV cell is empty (account_tax.py:5220-5226).
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const counts = {
  accountRows: accounts.length,
  accountGroups: accounts.filter((a) => a.xmlid.startsWith('iq_group_')).length,
  accountLeaves: accounts.filter((a) => !a.xmlid.startsWith('iq_group_')).length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 167,
  accountGroups: 30,
  accountLeaves: 137,
  taxGroups: 6,
  taxes: 5,
  percentTaxes: 5,
  groupTaxes: 0,
  repartitionLines: 20,
  tagNames: 0,
  fiscalPositionLinks: 0,
  originalTaxLinks: 0,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error('count drift: ' + key + ' = ' + counts[key] + ', expected ' + expected[key]);
  }
}

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
const accountCodes = new Set(accounts.map((a) => a.code));
if (accountCodes.size !== accounts.length) throw new Error('duplicate account code');
for (const account of accounts) {
  if (!account.xmlid) throw new Error('account without xmlid');
  if (!account.code) throw new Error('account without code: ' + account.xmlid);
  if (account.parentXmlid !== null && !accountXmlids.has(account.parentXmlid)) {
    throw new Error('dangling parent_id: ' + account.xmlid + ' -> ' + account.parentXmlid);
  }
}

const taxGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
if (taxGroupXmlids.size !== taxGroups.length) throw new Error('duplicate tax group xmlid');
for (const tax of taxes) {
  if (!tax.taxGroupXmlid || !taxGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error('dangling tax_group_id: ' + tax.xmlid + ' -> ' + tax.taxGroupXmlid);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid !== null && !accountXmlids.has(line.accountXmlid)) {
      throw new Error('dangling repartition account_id: ' + tax.xmlid + ' -> ' + line.accountXmlid);
    }
  }
}

// template_iq.py is the behavior source: code_digits 6, and every account
// xmlid it names must be a CSV row.
const codeDigits = /"code_digits"\s*:\s*"(\d+)"/.exec(templatePy)?.[1] ?? '';
if (codeDigits !== '6') throw new Error('template_iq.py code_digits drifted: ' + codeDigits);
const templateRefs = [...templatePy.matchAll(/['"](iq_account_[A-Za-z0-9_]+)['"]/g)].map(
  (m) => m[1],
);
for (const ref of templateRefs) {
  if (ref && !accountXmlids.has(ref)) {
    throw new Error('template_iq.py references an unknown account: ' + ref);
  }
}
if (new Set(templateRefs).size !== 16) {
  throw new Error('template_iq.py account defaults drifted: ' + new Set(templateRefs).size);
}

const bundle = {
  provenance: {
    module: 'l10n_iq',
    template: 'iq',
    odooCommit: '67611077d3ee',
    sources: [
      'models/template_iq.py',
      'data/template/account.account-iq.csv',
      'data/template/account.tax-iq.csv',
      'data/template/account.tax.group-iq.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  taxes,
};

await Bun.write(outFile, JSON.stringify(bundle, null, 2) + '\n');
process.stdout.write('wrote ' + outFile + '\n' + JSON.stringify(counts, null, 2) + '\n');
