/**
 * One-off generator for the Denmark (l10n_dk) chart deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_dk template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-dk/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_dk/data/template/account.account-dk.csv
 *   addons/l10n_dk/data/template/account.tax-dk.csv
 *   addons/l10n_dk/data/template/account.tax.group-dk.csv
 *   addons/l10n_dk/data/template/account.fiscal.position-dk.csv
 *   addons/l10n_dk/data/account.account.tag.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one repartition line (tax) or one account mapping (fiscal position)
 * each. Empty values are skipped. Tax tags split on TAX_TAG_DELIMITER '||'
 * (chart_template.py:33, :1344).
 *
 * The data files' ORM loading is out of scope for the port: this bundle is the
 * pure definition data, not a loader. The generator asserts every expected
 * count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { parseFiscalPositionCsv, parseTaxCsv } from './parse';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
// The pinned Odoo 20 checkout is read-only reference material; its location is
// machine-specific, so ODOO_OLD may point at it (default: sibling of the repo).
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_dk');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const file = Bun.file(resolve(l10nDir, relPath));
  const text = await file.text();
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

function translated(base: string, da: string): { en_US?: string; da_DK?: string } {
  const out: { en_US?: string; da_DK?: string } = {};
  if (base) out.en_US = base;
  if (da) out.da_DK = da;
  return out;
}

function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

const taxRows = await readCsv('data/template/account.tax-dk.csv');
const groupRows = await readCsv('data/template/account.tax.group-dk.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-dk.csv');
const accountRows = await readCsv('data/template/account.account-dk.csv');
const tagRows = await readCsv('data/account.account.tag.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const parsedFiscalPositions = parseFiscalPositionCsv(fpRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    sequence: Number(top['sequence'] ?? '0'),
    name: translated(top['name'] ?? '', top['name@da_DK'] ?? ''),
    description:
      top['description'] || top['description@da_DK']
        ? translated(top['description'] ?? '', top['description@da_DK'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@da_dk']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@da_dk'] ?? '')
        : null,
    invoiceLegalNotes:
      top['invoice_legal_notes'] || top['invoice_legal_notes@da_DK']
        ? translated(top['invoice_legal_notes'] ?? '', top['invoice_legal_notes@da_DK'] ?? '')
        : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    active: boolOf(top['active'] ?? '') ?? true,
    // The DK tax CSV has no tax_group_id column; Odoo assigns its default.
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@da_DK'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'DK',
}));

const fiscalPositions = [...parsedFiscalPositions.entries()].map(([xmlid, rec]) => ({
  xmlid,
  sequence: Number(rec.top['sequence'] ?? '0'),
  name: translated(rec.top['name'] ?? '', rec.top['name@da_DK'] ?? ''),
  autoApply: boolOf(rec.top['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(rec.top['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(rec.top['country_id'] ?? ''),
  countryGroupXmlid: rec.top['country_group_id'] || null,
  accountMappings: rec.accountMappings,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@da'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  active: boolOf(r['active'] ?? ''),
}));

const accountTags = tagRows.map((r) => ({
  xmlid: r['id'],
  name: r['name'],
  applicability: r['applicability'],
  countryCode: countryCodeOf(r['country_id/id'] ?? ''),
}));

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

const counts = {
  accountRows: accounts.length,
  accountTags: accountTags.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountLinks: fiscalPositions.reduce((s, f) => s + f.accountMappings.length, 0),
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((s, t) => s + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  fiscalPositionLinks: taxes.reduce((s, t) => s + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((s, t) => s + t.originalTaxXmlids.length, 0),
  childTaxLinks: taxes.reduce((s, t) => s + t.childrenTaxXmlids.length, 0),
};

// Self-verification: fail loudly on drift from the audited source counts.
const expected: Record<keyof typeof counts, number> = {
  accountRows: 488,
  accountTags: 489,
  taxGroups: 1,
  fiscalPositions: 4,
  fiscalPositionAccountLinks: 4,
  taxes: 69,
  percentTaxes: 69,
  groupTaxes: 0,
  repartitionLines: 350,
  tagNames: 11,
  fiscalPositionLinks: 106,
  originalTaxLinks: 8,
  childTaxLinks: 0,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
for (const tax of taxes) {
  for (const child of tax.childrenTaxXmlids) {
    if (!knownTaxXmlids.has(child))
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
  }
  for (const alt of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(alt))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
  }
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const fp of fiscalPositions) {
  for (const mapping of fp.accountMappings) {
    if (!knownAccountXmlids.has(mapping.srcXmlid))
      throw new Error(`dangling fiscal position src: ${fp.xmlid} -> ${mapping.srcXmlid}`);
    if (!knownAccountXmlids.has(mapping.destXmlid))
      throw new Error(`dangling fiscal position dest: ${fp.xmlid} -> ${mapping.destXmlid}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_dk',
    template: 'dk',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-dk.csv',
      'data/template/account.tax-dk.csv',
      'data/template/account.tax.group-dk.csv',
      'data/template/account.fiscal.position-dk.csv',
      'data/account.account.tag.csv',
    ],
  },
  counts,
  accountTags,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
