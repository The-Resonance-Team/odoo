/**
 * One-off generator for the Türkiye (l10n_tr) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_tr template sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-tr/generate/bundle.ts /path/to/odoo-old
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_tr/data/template/account.account-tr.csv
 *   addons/l10n_tr/data/template/account.tax.group-tr.csv
 *   addons/l10n_tr/data/template/account.tax-tr.csv
 *   addons/l10n_tr/data/template/account.fiscal.position-tr.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each. Empty values are skipped.
 * Tax tags split on TAX_TAG_DELIMITER '||' (:33, :1344).
 *
 * The two report XML files are NOT parsed here: they contain only
 * account.report records, no account.account.tag rows. They are ported
 * separately by generate/report.ts.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const odooOld = process.argv[2];
if (!odooOld) {
  throw new Error('usage: bun run packages/addon-l10n-tr/generate/bundle.ts <odoo-old root>');
}
const l10nDir = resolve(odooOld, 'addons/l10n_tr');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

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
  // 'base.tr' -> 'TR' (ISO code as stored in res.country.code); empty -> null.
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

function translated(base: string, turkish: string): { en_US?: string; tr_TR?: string } {
  const out: { en_US?: string; tr_TR?: string } = {};
  if (base) out.en_US = base;
  if (turkish) out.tr_TR = turkish;
  return out;
}

function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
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

const accountRows = await readCsv('data/template/account.account-tr.csv');
const groupRows = await readCsv('data/template/account.tax.group-tr.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-tr.csv');
const taxRows = await readCsv('data/template/account.tax-tr.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  const isGroup = top['amount_type'] === 'group';
  return {
    xmlid,
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    name: translated(top['name'] ?? '', top['name@tr'] ?? ''),
    description:
      top['description'] || top['description@tr']
        ? translated(top['description'] ?? '', top['description@tr'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@tr']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@tr'] ?? '')
        : null,
    // Group taxes carry no amount (Odoo default 0.0 applies); others keep the
    // exact CSV decimal text.
    amount: isGroup ? null : (top['amount'] ?? null),
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    // The TR tax CSV has no active column: Odoo's default true applies.
    active: boolOf(top['active'] ?? '') ?? true,
    taxGroupXmlid: top['tax_group_id'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    priceIncludeOverride: top['price_include_override'] || null,
    // The TR tax CSV has no include_base_amount column: Odoo default false.
    includeBaseAmount: false,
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

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] ?? '',
  parentXmlid: r['parent_id'] || null,
  name: translated(r['name'] ?? '', r['name@tr'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  active: boolOf(r['active'] ?? ''),
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', r['name@tr'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] ?? '',
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@tr'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

// Distinct tag names across all repartition lines, in first-seen order.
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

// Every reference must resolve to a known xmlid; fail loudly on drift.
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
for (const account of accounts) {
  if (account.parentXmlid && !knownAccountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
}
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
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_tr',
    template: 'tr',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-tr.csv',
      'data/template/account.tax.group-tr.csv',
      'data/template/account.tax-tr.csv',
      'data/template/account.fiscal.position-tr.csv',
    ],
  },
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
// Keep the generated data in the repository's formatter output so `bun fmt --check` stays green.
const formatted = Bun.spawnSync(['bun', 'fmt', outFile]);
if (formatted.exitCode !== 0) throw new Error(`bun fmt ${outFile} failed`);
const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  filiationLinks: taxes.reduce((sum, t) => sum + t.childrenTaxXmlids.length, 0),
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
};
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
