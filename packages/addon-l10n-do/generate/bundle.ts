/**
 * One-off generator for the Dominican Republic (l10n_do) chart bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_do template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-do/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_do/data/template/account.account-do.csv
 *   addons/l10n_do/data/template/account.tax-do.csv
 *   addons/l10n_do/data/template/account.tax.group-do.csv
 *   addons/l10n_do/data/template/account.fiscal.position-do.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400). Continuation rows with
 * an empty id belong to the previous record; relational list columns are
 * comma-separated, tax tag ids use TAX_TAG_DELIMITER ('||'). Odoo field
 * defaults are applied only where the bundle type documents them (active,
 * factor_percent); everything else stays null.
 *
 * The generator asserts every expected count and every cross-reference and
 * fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD_ROOT
  ? resolve(process.env.ODOO_OLD_ROOT)
  : resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_do');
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

interface ParsedPosition {
  top: Record<string, string>;
  accountLinks: { sourceXmlid: string; destinationXmlid: string }[];
}

function parseFiscalPositionCsv(rows: Record<string, string>[]): Map<string, ParsedPosition> {
  const res = new Map<string, ParsedPosition>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, accountLinks: [] });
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
    const source = row['account_ids/account_src_id'];
    const destination = row['account_ids/account_dest_id'];
    if (source || destination) {
      rec.accountLinks.push({ sourceXmlid: source ?? '', destinationXmlid: destination ?? '' });
    }
  }
  return res;
}

const accountRows = await readCsv('data/template/account.account-do.csv');
const taxRows = await readCsv('data/template/account.tax-do.csv');
const groupRows = await readCsv('data/template/account.tax.group-do.csv');
const positionRows = await readCsv('data/template/account.fiscal.position-do.csv');

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] ?? '',
  parentXmlid: r['parent_id'] || null,
  // Null is the Odoo field default (active True); the CSV writes it explicitly.
  active: boolOf(r['active'] ?? ''),
  code: r['code'] || null,
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    name: translated(top['name'] ?? '', top['name@es'] ?? ''),
    description:
      top['description'] || top['description@es']
        ? translated(top['description'] ?? '', top['description@es'] ?? '')
        : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    active: boolOf(top['active'] ?? ''),
    priceIncludeOverride: top['price_include_override'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    isrType: top['l10n_do_isr_type'] || null,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      // account.tax.repartition.line.factor_percent defaults to 100.
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'DO',
}));

const parsedPositions = parseFiscalPositionCsv(positionRows);
const positionXmlids = positionRows.filter((r) => r['id']).map((r) => r['id'] as string);
const fiscalPositions = positionXmlids.map((xmlid) => {
  const rec = parsedPositions.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed position ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@es'] ?? ''),
    countryCode: countryCodeOf(top['country_id'] ?? ''),
    accountLinks: rec.accountLinks,
  };
});

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountLinks: fiscalPositions.reduce((n, p) => n + p.accountLinks.length, 0),
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  tagNames: taxes.reduce(
    (n, t) => n + t.repartitionLines.reduce((m, l) => m + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  childTaxLinks: taxes.reduce((n, t) => n + t.childrenTaxXmlids.length, 0),
  originalTaxLinks: taxes.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
  isrTypedTaxes: taxes.filter((t) => t.isrType !== null).length,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 377,
  taxGroups: 15,
  fiscalPositions: 11,
  fiscalPositionAccountLinks: 3,
  taxes: 46,
  percentTaxes: 39,
  groupTaxes: 7,
  repartitionLines: 156,
  tagNames: 54,
  fiscalPositionLinks: 20,
  childTaxLinks: 17,
  originalTaxLinks: 17,
  isrTypedTaxes: 8,
};
let drift = false;
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (expected[key] !== 0 && counts[key] !== expected[key]) {
    drift = true;
    process.stderr.write(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}\n`);
  }
}

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const taxXmlidSet = new Set(taxXmlids);
const positionXmlidSet = new Set(positionXmlids);
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const child of tax.childrenTaxXmlids) {
    if (!taxXmlidSet.has(child))
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlidSet.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!positionXmlidSet.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const position of fiscalPositions) {
  for (const link of position.accountLinks) {
    if (!accountXmlids.has(link.sourceXmlid))
      throw new Error(`dangling position source: ${position.xmlid} -> ${link.sourceXmlid}`);
    if (!accountXmlids.has(link.destinationXmlid))
      throw new Error(
        `dangling position destination: ${position.xmlid} -> ${link.destinationXmlid}`,
      );
  }
}
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_do',
    template: 'do',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-do.csv',
      'data/template/account.tax-do.csv',
      'data/template/account.tax.group-do.csv',
      'data/template/account.fiscal.position-do.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

if (drift) process.exit(1);
await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
