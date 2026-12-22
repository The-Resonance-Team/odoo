/**
 * One-off generator for the Venezuela (l10n_ve) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ve template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-ve/generate/bundle.ts
 *
 * ODOO_OLD_DIR defaults to ../odoo-old next to the repository root.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ve/data/template/account.account-ve.csv
 *   addons/l10n_ve/data/template/account.tax.group-ve.csv
 *   addons/l10n_ve/data/template/account.tax-ve.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each (create_added is per row).
 * Empty values are skipped; translation columns are `<field>@<lang>`, and the
 * VE files use `@es` (chart_template.py:1356-1360).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ve');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function translated(base: string, es: string): { en_US?: string; es?: string } {
  const out: { en_US?: string; es?: string } = {};
  if (base) out.en_US = base;
  if (es) out.es = es;
  return out;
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

const accountRows = await readCsv('data/template/account.account-ve.csv');
const groupRows = await readCsv('data/template/account.tax.group-ve.csv');
const taxRows = await readCsv('data/template/account.tax-ve.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@es'] ?? ''),
    description:
      top['description'] || top['description@es']
        ? translated(top['description'] ?? '', top['description@es'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@es']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@es'] ?? '')
        : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    // The VE tax CSV has no children_tax_ids, include_base_amount or active
    // column: Odoo defaults apply (no children, base excluded, active true).
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => {
  const ref = r['country_id'] ?? '';
  const code = ref.split('.').pop() ?? '';
  return {
    xmlid: r['id'],
    name: translated(r['name'] ?? '', r['name@es'] ?? ''),
    countryCode: code === '' ? 'VE' : code.toUpperCase(),
  };
});

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
}));

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  taxGroupLinks: taxes.filter((t) => t.taxGroupXmlid !== null).length,
  repartitionAccountRefs: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.filter((l) => l.accountXmlid !== null).length,
    0,
  ),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 266,
  taxGroups: 4,
  taxes: 8,
  percentTaxes: 8,
  groupTaxes: 0,
  repartitionLines: 32,
  taxGroupLinks: 8,
  repartitionAccountRefs: 12,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Uniqueness and referential integrity.
const accountXmlids = new Set(accounts.map((a) => a.xmlid));
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
const accountCodes = new Set(accounts.map((a) => a.code));
if (accountCodes.size !== accounts.length) throw new Error('duplicate account code');
for (const account of accounts) {
  if (!/^\d{7}$/.test(account.code)) {
    throw new Error(`account ${account.xmlid} code ${account.code} is not 7 digits`);
  }
}
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid !== null && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid !== null && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ve',
    template: 've',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-ve.csv',
      'data/template/account.tax.group-ve.csv',
      'data/template/account.tax-ve.csv',
    ],
  },
  accounts,
  taxGroups,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
