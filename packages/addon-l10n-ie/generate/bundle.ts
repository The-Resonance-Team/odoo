/**
 * One-off generator for the Ireland (l10n_ie) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ie template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-ie/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ie/data/template/account.account-ie.csv
 *   addons/l10n_ie/data/template/account.tax-ie.csv
 *   addons/l10n_ie/data/template/account.tax.group-ie.csv
 *   addons/l10n_ie/data/template/account.fiscal.position-ie.csv
 *   addons/l10n_ie/data/account.account.tag.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py): a row with an `id` starts a
 * record; following rows without an `id` are continuations that append one
 * repartition_line_ids entry each, grouped by the slash path. Empty values
 * are skipped. Tax tags split on TAX_TAG_DELIMITER '||'.
 *
 * References to this module's own records are stored bare
 * (l10n_ie.l10n_ie_account_tag_x -> l10n_ie_account_tag_x); references into
 * other modules keep their full xmlid (account.account_tag_investing).
 *
 * tax_report-ie.xml is parsed by generate/report.ts, not here.
 *
 * After generating, run `bun fmt packages/addon-l10n-ie`: the emitted JSON is
 * checked by the repository formatter.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ie');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

const TAX_TAG_DELIMITER = '||';

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

function translated(base: string): { en_US?: string } {
  return base ? { en_US: base } : {};
}

function splitList(value: string, separator: string): readonly string[] {
  if (!value) return [];
  return value
    .split(separator)
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

/** This module's xmlid without its namespace; other modules stay qualified. */
function bareRef(xmlid: string): string {
  return xmlid.startsWith('l10n_ie.') ? xmlid.slice('l10n_ie.'.length) : xmlid;
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const result = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!result.has(lastId)) result.set(lastId, { top: {}, repartition: [] });
      const record = result.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const record = result.get(lastId);
    if (!record) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[field] = value;
    }
  }
  return result;
}

const taxRows = await readCsv('data/template/account.tax-ie.csv');
const groupRows = await readCsv('data/template/account.tax.group-ie.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-ie.csv');
const accountRows = await readCsv('data/template/account.account-ie.csv');
const tagRows = await readCsv('data/account.account.tag.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id']);

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid);
  if (!record) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = record.top;
  return {
    xmlid,
    name: translated(top['name'] ?? ''),
    description: top['description'] ? translated(top['description']) : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label']) : null,
    invoiceLegalNotes: top['invoice_legal_notes'] || null,
    amount: top['amount'] || null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    // The IE CSV has no sequence/tax_scope columns: Odoo defaults apply
    // (sequence 1, no scope). `active` is explicit on every tax row.
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    taxScope: top['tax_scope'] || null,
    active: boolOf(top['active'] ?? '') ?? true,
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: record.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? ''),
}));

const fiscalPositions = fpRows.map((row) => ({
  xmlid: row['id'] as string,
  sequence: Number(row['sequence'] ?? '0'),
  name: translated(row['name'] ?? ''),
  autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
  active: boolOf(row['active'] ?? '') ?? true,
  countryCode: countryCodeOf(row['country_id'] ?? ''),
  countryGroupXmlid: row['country_group_id'] || null,
}));

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] as string,
  code: row['code'] ?? '',
  name: translated(row['name'] ?? ''),
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
  tagXmlids: splitList(row['tag_ids'] ?? '', ',').map(bareRef),
}));

const accountTags = tagRows.map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? ''),
  applicability: row['applicability'] ?? '',
  countryCode: countryCodeOf(row['country_id/id'] ?? ''),
}));

const taxTagNames: string[] = [];
const seenTagNames = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (!seenTagNames.has(name)) {
        seenTagNames.add(name);
        taxTagNames.push(name);
      }
    }
  }
}
const counts = {
  accountRows: accounts.length,
  accountTags: accountTags.length,
  accountTagLinks: accounts.reduce((sum, account) => sum + account.tagXmlids.length, 0),
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  saleTaxes: taxes.filter((tax) => tax.typeTaxUse === 'sale').length,
  purchaseTaxes: taxes.filter((tax) => tax.typeTaxUse === 'purchase').length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  taxTagNames: taxTagNames.length,
  taxAlternativeLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
};

// Fail closed on drift: re-check every count when the generator is re-run.
const expected: Record<keyof typeof counts, number> = {
  accountRows: 145,
  accountTags: 81,
  accountTagLinks: 211,
  taxGroups: 5,
  fiscalPositions: 4,
  taxes: 44,
  saleTaxes: 16,
  purchaseTaxes: 28,
  percentTaxes: 44,
  groupTaxes: 0,
  repartitionLines: 190,
  taxTagNames: 8,
  taxAlternativeLinks: 42,
  fiscalPositionLinks: 66,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}
const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((group) => group.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((fp) => fp.xmlid));
const knownAccountXmlids = new Set(accounts.map((account) => account.xmlid));
const knownAccountTagXmlids = new Set(accountTags.map((tag) => tag.xmlid));
for (const tax of taxes) {
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const account of accounts) {
  for (const tag of account.tagXmlids) {
    if (tag.startsWith('l10n_ie_') && !knownAccountTagXmlids.has(tag)) {
      throw new Error(`dangling account tag_ids: ${account.xmlid} -> ${tag}`);
    }
  }
}
const bundle = {
  provenance: {
    module: 'l10n_ie',
    template: 'ie',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-ie.csv',
      'data/template/account.tax-ie.csv',
      'data/template/account.tax.group-ie.csv',
      'data/template/account.fiscal.position-ie.csv',
      'data/account.account.tag.csv',
    ],
    reportXml: 'data/tax_report-ie.xml (parsed by generate/report.ts)',
  },
  counts,
  accountTags,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  taxTagNames,
};
await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
