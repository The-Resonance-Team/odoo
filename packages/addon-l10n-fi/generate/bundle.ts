/**
 * One-off generator for the Finland (l10n_fi) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_fi template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-fi/generate/bundle.ts
 *
 * ODOO_OLD_DIR defaults to ../odoo-old next to the repository root.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_fi/data/template/account.account-fi.csv
 *   addons/l10n_fi/data/template/account.tax.group-fi.csv
 *   addons/l10n_fi/data/template/account.tax-fi.csv
 *   addons/l10n_fi/data/template/account.fiscal.position-fi.csv
 *   addons/l10n_fi/data/account_account_tag_data.xml
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an id starts
 * a record; following rows without an id are continuations that append one
 * repartition_line_ids entry each. Empty values are skipped. Tax tags split on
 * TAX_TAG_DELIMITER '||' (:33, :1344); the Finnish data carries one tag per
 * line. Duplicate account-tag xmlids in the XML merge in document order, as
 * Odoo's XML loader would.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { readOdooRecords } from './odoo-records';
import { parseTaxCsv } from './tax-csv';
import { boolOf, countryCodeOf, splitList, translated, type TranslatedText } from './values';
import { parseXml } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_fi');
const outFile = resolve(generatorDir, '../lib/bundle.json');
const MODULE = 'l10n_fi';
const TAX_TAG_DELIMITER = '||';
const ODOO_COMMIT = '67611077d3ee';

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

function bareXmlid(xmlid: string): string {
  return xmlid.startsWith(`${MODULE}.`) ? xmlid.slice(MODULE.length + 1) : xmlid;
}

interface AccountTagRow {
  xmlid: string;
  name: TranslatedText;
  applicability: string | null;
}

// --- account.account.tag records, merged in document order -----------------
const tagDoc = parseXml(await readText('data/account_account_tag_data.xml'));
const tagMap = new Map<string, AccountTagRow>();
for (const record of readOdooRecords(tagDoc, new Set())) {
  if (record.model !== 'account.account.tag') continue;
  const xmlid = record.id;
  const previous = tagMap.get(xmlid);
  tagMap.set(xmlid, {
    xmlid,
    name: translated(
      record.fields.get('name')?.text || previous?.name.en_US || '',
      record.fields.get('name@fi')?.text || previous?.name.fi_FI || '',
    ),
    applicability: record.fields.get('applicability')?.text || previous?.applicability || null,
  });
}
const accountTags = [...tagMap.values()];

// --- account.account rows ---------------------------------------------------
const accountRows = await readCsv('data/template/account.account-fi.csv');
const accounts = accountRows
  .filter((r) => r['id'])
  .map((r) => ({
    xmlid: r['id'] as string,
    code: r['code'] ?? '',
    name: translated(r['name'] ?? '', r['name@fi'] ?? ''),
    accountType: r['account_type'] ?? '',
    reconcile: boolOf(r['reconcile'] ?? ''),
    nonTrade: boolOf(r['non_trade'] ?? ''),
    tagXmlids: splitList(r['tag_ids'] ?? '', ',').map(bareXmlid),
  }));

// --- account.tax.group rows -------------------------------------------------
const groupRows = await readCsv('data/template/account.tax.group-fi.csv');
const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@fi'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

// --- account.fiscal.position rows ------------------------------------------
const fpRows = await readCsv('data/template/account.fiscal.position-fi.csv');
const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@fi'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  sequence: Number(r['sequence'] || '0'),
  countryGroupXmlid: r['country_group_id'] || null,
}));

// --- account.tax rows -------------------------------------------------------
const taxRows = await readCsv('data/template/account.tax-fi.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);
const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  const isGroup = top['amount_type'] === 'group';
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@fi'] ?? ''),
    description:
      top['description'] || top['description@fi']
        ? translated(top['description'] ?? '', top['description@fi'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@fi']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@fi'] ?? '')
        : null,
    amount: isGroup ? null : (top['amount'] ?? null),
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    active: boolOf(top['active'] ?? '') ?? true,
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    taxGroupXmlid: top['tax_group_id'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    invoiceLegalNotes: top['invoice_legal_notes'] || null,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      accountXmlid: line['account_id'] || null,
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
    })),
  };
});

// Distinct tag names across all repartition lines, in first-seen order.
const taxTagNames: string[] = [];
const tagSeen = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (!tagSeen.has(name)) {
        tagSeen.add(name);
        taxTagNames.push(name);
      }
    }
  }
}

// --- Counts (asserted against the source files) ----------------------------
const counts = {
  accountRows: accounts.length,
  accountTags: accountTags.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType !== 'group').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  taxTagNames: taxTagNames.length,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  accountsWithTags: accounts.filter((a) => a.tagXmlids.length > 0).length,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 971,
  accountTags: 134,
  taxGroups: 6,
  fiscalPositions: 6,
  taxes: 52,
  percentTaxes: 52,
  groupTaxes: 0,
  repartitionLines: 238,
  taxTagNames: 19,
  fiscalPositionLinks: 78,
  originalTaxLinks: 51,
  accountsWithTags: 899,
};

process.stdout.write(`${JSON.stringify(counts, null, 2)}\n`);
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// --- Referential checks ----------------------------------------------------
const knownTags = new Set(accountTags.map((t) => t.xmlid));
for (const account of accounts) {
  for (const tag of account.tagXmlids) {
    if (!knownTags.has(tag)) throw new Error(`dangling account tag: ${account.xmlid} -> ${tag}`);
  }
}
const knownTaxes = new Set(taxXmlids);
const knownGroups = new Set(taxGroups.map((g) => g.xmlid));
const knownPositions = new Set(fiscalPositions.map((f) => f.xmlid));
for (const tax of taxes) {
  for (const child of tax.childrenTaxXmlids) {
    if (!knownTaxes.has(child))
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
  }
  for (const alt of tax.originalTaxXmlids) {
    if (!knownTaxes.has(alt)) throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
  }
  if (tax.taxGroupXmlid && !knownGroups.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownPositions.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
}

const bundle = {
  provenance: {
    module: MODULE,
    odooCommit: ODOO_COMMIT,
    sources: [
      'data/template/account.account-fi.csv',
      'data/template/account.tax.group-fi.csv',
      'data/template/account.tax-fi.csv',
      'data/template/account.fiscal.position-fi.csv',
      'data/account_account_tag_data.xml',
    ],
    reportXml: 'data/account_tax_report_line.xml (see lib/report-bundle.json)',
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
process.stdout.write(`wrote ${outFile}\n`);
