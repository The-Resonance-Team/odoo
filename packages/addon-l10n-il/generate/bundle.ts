/**
 * One-off generator for the Israel (l10n_il) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_il template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_PATH=/path/to/odoo-old bun run packages/addon-l10n-il/generate/bundle.ts
 *
 * ODOO_OLD_PATH defaults to <repo>/../odoo-old. The emitted JSON is
 * deployment data; run `bun fmt` on it after regenerating.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_il/data/template/account.account-il.csv
 *   addons/l10n_il/data/template/account.tax.group-il.csv
 *   addons/l10n_il/data/template/account.fiscal.position-il.csv
 *   addons/l10n_il/data/template/account.tax-il.csv
 *   addons/l10n_il/data/account_account_tag.xml
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): empty values are
 * skipped (Odoo defaults apply), char values are stripped, boolean columns
 * are literal-evaluated, and '/' keys build one x2many command per path.
 * The tax CSV's continuation rows (empty id) extend the previous tax.
 *
 * The generator asserts every expected count and every cross reference, and
 * fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';
import { parseXml, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_PATH ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_il');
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

function fieldValue(record: XmlElement, name: string): string {
  const field = record.children.find(
    (child) => child.tag === 'field' && child.attrs['name'] === name,
  );
  return field ? field.text.trim() : '';
}

function recordsOf(root: XmlElement, model: string): XmlElement[] {
  const found: XmlElement[] = [];
  const visit = (element: XmlElement): void => {
    if (element.tag === 'record' && element.attrs['model'] === model) found.push(element);
    for (const child of element.children) visit(child);
  };
  visit(root);
  return found;
}

const accountRows = await readCsv('data/template/account.account-il.csv');
const groupRows = await readCsv('data/template/account.tax.group-il.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-il.csv');
const taxRows = await readCsv('data/template/account.tax-il.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const tagDoc = parseXml(await readText('data/account_account_tag.xml'));
const accountTags = recordsOf(tagDoc, 'account.account.tag').map((record) => ({
  xmlid: record.attrs['id'] as string,
  name: translated(fieldValue(record, 'name'), fieldValue(record, 'name@he_IL')),
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@he_IL'] ?? ''),
  code: r['code'] || null,
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@he_IL'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] as string,
  // The CSV sequence column is unquoted and may be empty: Odoo Integer default 0.
  sequence: Number(r['sequence'] || '0'),
  name: translated(r['name'] ?? '', r['name@he_IL'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    name: translated(top['name'] ?? '', ''),
    description: top['description']
      ? translated(top['description'], top['description@he_IL'] ?? '')
      : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    amount: top['amount'] ?? null,
    // No amount_type column means Odoo's default.
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    priceIncludeOverride: top['price_include_override'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const counts = {
  accounts: accounts.length,
  accountGroups: accounts.filter((a) => a.active === false).length,
  accountTags: accountTags.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  divisionTaxes: taxes.filter((t) => t.amountType === 'division').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  taxTagNames: new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames))).size,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 96,
  accountGroups: 10,
  accountTags: 5,
  taxGroups: 4,
  fiscalPositions: 6,
  taxes: 13,
  percentTaxes: 12,
  divisionTaxes: 1,
  repartitionLines: 58,
  taxTagNames: 10,
  fiscalPositionLinks: 15,
  originalTaxLinks: 7,
};
const drift = (Object.keys(expected) as (keyof typeof counts)[])
  .filter((key) => counts[key] !== expected[key])
  .map((key) => `${key} = ${counts[key]}, expected ${expected[key]}`);
if (drift.length > 0) throw new Error(`count drift: ${drift.join('; ')}`);

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const tagXmlids = new Set(accountTags.map((t) => t.xmlid));
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const fpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const taxSet = new Set(taxXmlids);
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
if (groupXmlids.size !== taxGroups.length) throw new Error('duplicate tax group xmlid');
if (fpXmlids.size !== fiscalPositions.length) throw new Error('duplicate fiscal position xmlid');
if (taxSet.size !== taxes.length) throw new Error('duplicate tax xmlid');
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
  for (const tag of account.tagXmlids) {
    if (tag.startsWith('l10n_il.') && !tagXmlids.has(tag.slice('l10n_il.'.length))) {
      throw new Error(`dangling l10n_il tag_ids: ${account.xmlid} -> ${tag}`);
    }
  }
}
for (const group of taxGroups) {
  if (group.countryCode !== 'IL') throw new Error(`tax group ${group.xmlid} is not Israeli`);
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxSet.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_il',
    template: 'il',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-il.csv',
      'data/template/account.tax.group-il.csv',
      'data/template/account.fiscal.position-il.csv',
      'data/template/account.tax-il.csv',
      'data/account_account_tag.xml',
    ],
  },
  counts,
  accountTags,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
