/**
 * One-off generator for the Lithuania (l10n_lt) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_lt template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-lt/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_lt/data/template/account.account-lt.csv
 *   addons/l10n_lt/data/template/account.tax-lt.csv
 *   addons/l10n_lt/data/template/account.tax.group-lt.csv
 *   addons/l10n_lt/data/template/account.fiscal.position-lt.csv
 *   addons/l10n_lt/data/account_account_tag_data.xml
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an id starts
 * (or continues) a record, every row with a non-empty x2many column appends one
 * repartition line, empty values are skipped, and char values are stripped.
 * Tax tag lists split on TAX_TAG_DELIMITER '||' (chart_template.py:33).
 * Repartition factor_percent falls back to the model default 100.
 *
 * The account tag XML rows are carried with their bare record ids; account
 * rows keep the CSV's module-qualified tag references verbatim.
 *
 * The generator asserts every expected count and every cross-reference, and
 * fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';
import { parseXml } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
// The pinned Odoo checkout is a sibling of the repository by default; set
// ODOO_OLD_DIR when it lives elsewhere.
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_lt');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const TAX_TAG_DELIMITER = '||';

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

/** _parse_csv for the tax template: one record per id row, one x2many line per row. */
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
          rec.top[key] = key.includes('@') ? value : value.trim();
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
      if (line) line[fname] = value.trim();
    }
  }
  return res;
}

const taxRows = await readCsv('data/template/account.tax-lt.csv');
const groupRows = await readCsv('data/template/account.tax.group-lt.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-lt.csv');
const accountRows = await readCsv('data/template/account.account-lt.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const tagXml = await readText('data/account_account_tag_data.xml');
const tagRoot = parseXml(tagXml).find((node) => node.tag === 'odoo');
if (!tagRoot) throw new Error('no <odoo> root in account_account_tag_data.xml');
const fieldText = (record: (typeof tagRoot.children)[number], name: string): string | null => {
  const field = record.children.find((child) => child.tag === 'field' && child.attrs.name === name);
  return field ? (field.attrs.eval ?? field.text) : null;
};
const tags = tagRoot.children
  .filter((node) => node.tag === 'record' && node.attrs.model === 'account.account.tag')
  .map((record) => ({
    xmlid: record.attrs.id ?? '',
    name: fieldText(record, 'name') ?? '',
    applicability: fieldText(record, 'applicability') ?? '',
    color: fieldText(record, 'color') === null ? null : Number(fieldText(record, 'color')),
  }));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@lt'] ?? ''),
    description: top['description']
      ? translated(top['description'], top['description@lt'] ?? '')
      : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    taxCode: top['l10n_lt_tax_code'] || null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
      // Exact CSV decimal text; account.tax.repartition.line default is 100.
      factorPercent: line['factor_percent'] ?? '100',
      // Not in the CSV: Odoo computes it (_compute_use_in_tax_closing).
      useInTaxClosing: line['use_in_tax_closing'] ? boolOf(line['use_in_tax_closing']) : null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@lt'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'LT',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@lt'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@lt'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
}));

// Cross-reference checks.
const knownAccounts = new Set(accounts.map((a) => a.xmlid));
const knownTaxes = new Set(taxXmlids);
const knownGroups = new Set(taxGroups.map((g) => g.xmlid));
const knownFps = new Set(fiscalPositions.map((f) => f.xmlid));
const knownTags = new Set(tags.map((t) => t.xmlid));
if (knownTaxes.size !== taxes.length) throw new Error('duplicate tax xmlid');
if (knownAccounts.size !== accounts.length) throw new Error('duplicate account xmlid');
if (knownTags.size !== tags.length) throw new Error('duplicate tag xmlid');
for (const account of accounts) {
  for (const ref of account.tagXmlids) {
    // account.account_tag_financing is account-module base data, not ours.
    if (!ref.startsWith('l10n_lt.')) continue;
    const bare = ref.slice('l10n_lt.'.length);
    if (!knownTags.has(bare)) throw new Error(`dangling account tag: ${account.xmlid} -> ${ref}`);
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroups.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFps.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxes.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccounts.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const group of taxGroups) {
  if (group.countryCode !== 'LT') throw new Error(`tax group country ${group.countryCode}`);
}

const allLines = taxes.flatMap((t) => t.repartitionLines);
const distinctTagNames = [...new Set(allLines.flatMap((l) => l.tagNames))];

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: allLines.length,
  tagRows: tags.length,
  tagNames: distinctTagNames.length,
  taxesWithTaxCode: taxes.filter((t) => t.taxCode !== null).length,
  fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  alternativeLinks: taxes.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
  accountTagLinks: accounts.reduce((n, a) => n + a.tagXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 189,
  taxGroups: 5,
  fiscalPositions: 4,
  taxes: 57,
  percentTaxes: 57,
  groupTaxes: 0,
  repartitionLines: 260,
  tagRows: 87,
  tagNames: 23,
  taxesWithTaxCode: 57,
  fiscalPositionLinks: 89,
  alternativeLinks: 9,
  accountTagLinks: 189,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_lt',
    template: 'lt',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-lt.csv',
      'data/template/account.tax-lt.csv',
      'data/template/account.tax.group-lt.csv',
      'data/template/account.fiscal.position-lt.csv',
      'data/account_account_tag_data.xml',
    ],
    reportXml: 'data/tax_report_data.xml (carried by lib/report.ts, not this bundle)',
  },
  counts,
  accounts,
  taxGroups,
  taxes,
  fiscalPositions,
  tags,
  tagNames: distinctTagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
