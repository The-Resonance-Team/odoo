/**
 * One-off generator for the Slovenian (l10n_si) chart deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_si template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-si/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_si/data/template/account.account-si.csv
 *   addons/l10n_si/data/template/account.tax.group-si.csv
 *   addons/l10n_si/data/template/account.fiscal.position-si.csv
 *   addons/l10n_si/data/template/account.tax-si.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): char values are
 * stripped, '@' translation columns are kept verbatim, and each
 * `repartition_line_ids/...` path in a tax row creates one o2m command.
 * Template-relative xmlids are kept as written in the CSV (the chart loader
 * resolves them under the company, chart_template.py:1267-1271).
 *
 * The generator asserts every expected count and every cross-reference, and
 * fails loudly on drift.
 */
import { resolve } from 'node:path';

import { boolOf, countryCodeOf, parseCsv, splitList, toObjects, translated } from './support';

const repoRoot = resolve(import.meta.dir, '../../..');
// The pinned Odoo 20 checkout: ODOO_OLD overrides the sibling-checkout default.
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_si');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

const accountRows = await readCsv('data/template/account.account-si.csv');
const groupRows = await readCsv('data/template/account.tax.group-si.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-si.csv');
const taxRows = await readCsv('data/template/account.tax-si.csv');

// _parse_csv strips char values but keeps '@' translation columns verbatim
// (chart_template.py:1346-1400). No SI top-level value needs stripping, so the
// bundle can keep the raw CSV text and still equal what Odoo loads (a lone
// space appears only in an ignored continuation-row column).
for (const row of [...accountRows, ...groupRows, ...fpRows, ...taxRows]) {
  if (!row['id']) continue;
  for (const [key, value] of Object.entries(row)) {
    if (key.includes('@') || key.includes('/')) continue;
    if (value !== value.trim()) {
      throw new Error(`untrimmed CSV value ${key}: ${JSON.stringify(value)}`);
    }
  }
}

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  code: r['code'] as string,
  accountType: r['account_type'] as string,
  name: translated(r['name'] as string, r['name@sl'] as string),
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  parentXmlid: r['parent_id'] || null,
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] as string, r['name@sl'] as string),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'SI',
}));

interface FiscalPosition {
  xmlid: string;
  name: { en_US: string; sl?: string };
  sequence: number;
  autoApply: boolean;
  vatRequired: boolean;
  countryCode: string | null;
  countryGroupXmlid: string | null;
  accountPairs: { sourceXmlid: string; destinationXmlid: string }[];
}

const fiscalPositions: FiscalPosition[] = [];
for (const row of fpRows) {
  if (row['id']) {
    fiscalPositions.push({
      xmlid: row['id'],
      name: translated(row['name'] ?? '', row['name@sl'] ?? ''),
      sequence: Number(row['sequence'] || '0'),
      autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
      vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
      countryCode: countryCodeOf(row['country_id'] ?? ''),
      countryGroupXmlid: row['country_group_id'] || null,
      accountPairs: [],
    });
  }
  const position = fiscalPositions[fiscalPositions.length - 1];
  const source = row['account_ids/account_src_id'];
  const destination = row['account_ids/account_dest_id'];
  if (position && source && destination) {
    position.accountPairs.push({ sourceXmlid: source, destinationXmlid: destination });
  }
}

interface Tax {
  xmlid: string;
  sequence: number | null;
  invoiceLabel: { en_US: string } | null;
  description: { en_US: string; sl?: string } | null;
  name: { en_US: string };
  amount: string | null;
  amountType: string;
  typeTaxUse: string;
  taxGroupXmlid: string | null;
  active: boolean | null;
  fiscalPositionXmlids: readonly string[];
  originalTaxXmlids: readonly string[];
  invoiceLegalNotes: string | null;
  repartitionLines: {
    factorPercent: string;
    repartitionType: string;
    documentType: string;
    tagNames: readonly string[];
    accountXmlid: string | null;
  }[];
}

const taxes: Tax[] = [];
for (const row of taxRows) {
  if (row['id']) {
    taxes.push({
      xmlid: row['id'],
      sequence: row['sequence'] ? Number(row['sequence']) : null,
      invoiceLabel: row['invoice_label'] ? translated(row['invoice_label'], '') : null,
      description: row['description']
        ? translated(row['description'], row['description@sl'] ?? '')
        : null,
      name: translated(row['name'] ?? '', ''),
      amount: row['amount'] || null,
      amountType: row['amount_type'] || 'percent',
      typeTaxUse: row['type_tax_use'] ?? '',
      taxGroupXmlid: row['tax_group_id'] || null,
      active: boolOf(row['active'] ?? ''),
      fiscalPositionXmlids: splitList(row['fiscal_position_ids'] ?? '', ','),
      originalTaxXmlids: splitList(row['original_tax_ids'] ?? '', ','),
      invoiceLegalNotes: row['invoice_legal_notes'] || null,
      repartitionLines: [],
    });
  }
  const tax = taxes[taxes.length - 1];
  if (!tax) continue;
  const createdPaths = new Set<string>();
  for (const [key, value] of Object.entries(row)) {
    if (!key.includes('/') || !value) continue;
    const slash = key.indexOf('/');
    const pathStr = key.slice(0, slash);
    const fname = key.slice(slash + 1);
    if (!createdPaths.has(pathStr)) {
      createdPaths.add(pathStr);
      tax.repartitionLines.push({
        factorPercent: '100',
        repartitionType: '',
        documentType: '',
        tagNames: [],
        accountXmlid: null,
      });
    }
    const line = tax.repartitionLines[tax.repartitionLines.length - 1];
    if (!line) continue;
    if (fname === 'factor_percent') line.factorPercent = value;
    else if (fname === 'repartition_type') line.repartitionType = value;
    else if (fname === 'document_type') line.documentType = value;
    else if (fname === 'tag_ids') line.tagNames = splitList(value, '||');
    else if (fname === 'account_id') line.accountXmlid = value;
  }
}

const taxTagNames = [
  ...new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames))),
].sort();

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountPairs: fiscalPositions.reduce((n, f) => n + f.accountPairs.length, 0),
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  taxTagNames: taxTagNames.length,
  fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
  invoiceLegalNotes: taxes.filter((t) => t.invoiceLegalNotes).length,
  translatedAccountNames: accounts.filter((a) => a.name.sl).length,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 607,
  taxGroups: 8,
  fiscalPositions: 5,
  fiscalPositionAccountPairs: 15,
  taxes: 57,
  percentTaxes: 57,
  groupTaxes: 0,
  repartitionLines: 256,
  taxTagNames: 73,
  fiscalPositionLinks: 133,
  originalTaxLinks: 21,
  invoiceLegalNotes: 3,
  translatedAccountNames: 607,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const taxXmlids = new Set(taxes.map((t) => t.xmlid));
const taxGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const fiscalPositionXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
if (taxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !taxGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fiscalPositionXmlids.has(fp)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
    }
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const fp of fiscalPositions) {
  for (const pair of fp.accountPairs) {
    for (const xmlid of [pair.sourceXmlid, pair.destinationXmlid]) {
      if (!accountXmlids.has(xmlid)) {
        throw new Error(`dangling fiscal position account: ${fp.xmlid} -> ${xmlid}`);
      }
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_si',
    template: 'si',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-si.csv',
      'data/template/account.tax.group-si.csv',
      'data/template/account.fiscal.position-si.csv',
      'data/template/account.tax-si.csv',
    ],
  },
  counts,
  taxTagNames,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
