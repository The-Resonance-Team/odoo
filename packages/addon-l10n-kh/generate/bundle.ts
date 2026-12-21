/**
 * One-off generator for the Cambodia (l10n_kh) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_kh template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-kh/generate/bundle.ts
 *   bun fmt packages/addon-l10n-kh
 *
 * ODOO_OLD defaults to ../odoo-old next to the repository root.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_kh/data/template/account.account-kh.csv
 *   addons/l10n_kh/data/template/account.fiscal.position-kh.csv
 *   addons/l10n_kh/data/template/account.tax.group-kh.csv
 *   addons/l10n_kh/data/template/account.tax-kh.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py): a row with an `id` starts a
 * record; following rows without an `id` are continuations that append one
 * `repartition_line_ids` entry per path created in that row. Empty values are
 * skipped. Tax tags split on TAX_TAG_DELIMITER '||'.
 *
 * The two tax-report XML files (data/form_t7001.xml, data/form_wt003.xml) are
 * not parsed: their ORM loading and report structure are out of scope for this
 * package (docs/diff/l10n-kh.md).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_kh');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

const TAX_TAG_DELIMITER = '||';

function boolOf(value: string | undefined): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string | undefined): string | null {
  if (!xmlid) return null;
  const code = xmlid.split('.').pop() ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** Base text under en_US, plus the CSV translation column under its own suffix. */
function translated(
  base: string | undefined,
  extra: string | undefined,
  locale: string,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (base) out.en_US = base;
  if (extra) out[locale] = extra;
  return out;
}

function splitList(value: string | undefined, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** _parse_csv continuation handling for the account.tax template rows. */
function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, repartition: [] });
      const rec = res.get(lastId) as ParsedTax;
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        rec.top[key] = value;
      }
    }
    if (!lastId) continue;
    const rec = res.get(lastId) as ParsedTax;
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
      const line = rec.repartition[rec.repartition.length - 1] as Record<string, string>;
      line[fname] = value;
    }
  }
  return res;
}

const taxRows = await readCsv('data/template/account.tax-kh.csv');
const groupRows = await readCsv('data/template/account.tax.group-kh.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-kh.csv');
const accountRows = await readCsv('data/template/account.account-kh.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  const description = translated(top['description'], top['description@kh'], 'kh');
  const invoiceLabel = translated(top['invoice_label'], undefined, 'en_US');
  return {
    xmlid,
    name: translated(top['name'], undefined, 'en_US'),
    description: Object.keys(description).length > 0 ? description : null,
    invoiceLabel: Object.keys(invoiceLabel).length > 0 ? invoiceLabel : null,
    // The KH CSV has no group taxes: every amount is the exact decimal text.
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    isWithholdingTax: boolOf(top['is_withholding_tax']) ?? false,
    // Empty means the Odoo default true.
    active: boolOf(top['active']) ?? true,
    taxGroupXmlid: top['tax_group_id'] || null,
    originalTaxXmlids: splitList(top['original_tax_ids'], ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'], ','),
    repartitionLines: rec.repartition.map((line) => ({
      factorPercent: line['factor_percent'] ?? '100',
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      accountXmlid: line['account_id'] || null,
      tagNames: splitList(line['tag_ids'], TAX_TAG_DELIMITER),
      useInTaxClosing: boolOf(line['use_in_tax_closing']),
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'], undefined, 'en_US'),
  countryCode: countryCodeOf(r['country_id']) ?? 'KH',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'], r['name@km_KH'], 'km_KH'),
  autoApply: boolOf(r['auto_apply']) ?? false,
  countryCode: countryCodeOf(r['country_id']),
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  parentXmlid: r['parent_id'] || null,
  active: boolOf(r['active']),
  code: r['code'] ?? '',
  name: translated(r['name'], r['name@km_KH'], 'km_KH'),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile']),
  nonTrade: boolOf(r['non_trade']),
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
  accountGroups: accounts.filter((a) => a.active === false).length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
};

// Self-verification: fail loudly on drift from the audited source counts.
const expected: Record<keyof typeof counts, number> = {
  accountRows: 191,
  accountGroups: 85,
  taxGroups: 13,
  fiscalPositions: 3,
  taxes: 47,
  percentTaxes: 47,
  groupTaxes: 0,
  repartitionLines: 196,
  tagNames: 48,
  alternativeLinks: 12,
  fiscalPositionLinks: 47,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every cross-reference must resolve inside the bundle.
const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const taxXmlidSet = new Set(taxXmlids);
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const fpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const alt of tax.originalTaxXmlids) {
    if (!taxXmlidSet.has(alt)) throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_kh',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-kh.csv',
      'data/template/account.fiscal.position-kh.csv',
      'data/template/account.tax.group-kh.csv',
      'data/template/account.tax-kh.csv',
    ],
    reportXml: 'data/form_t7001.xml, data/form_wt003.xml (not parsed: reports are out of scope)',
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
