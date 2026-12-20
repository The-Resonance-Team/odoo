/**
 * One-off generator for the Luxembourg (l10n_lu) chart bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_lu template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-lu/generate/bundle.ts
 *
 * ODOO_OLD defaults to ../odoo-old next to the repository root.
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): empty values are
 * skipped, a row with an id starts a record, and a blank-id row continues the
 * previous record's one2many paths (repartition_line_ids here).
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_lu/data/template/account.account-lu.csv
 *   addons/l10n_lu/data/template/account.tax-lu.csv
 *   addons/l10n_lu/data/template/account.tax.group-lu.csv
 *   addons/l10n_lu/data/template/account.fiscal.position-lu.csv
 *   addons/l10n_lu/data/account.account.tag.csv
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, intOf, splitList, translations } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_lu');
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

/** Group the tax CSV exactly like _parse_csv: id rows open records, blank ids continue them. */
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

const accountRows = await readCsv('data/template/account.account-lu.csv');
const taxRows = await readCsv('data/template/account.tax-lu.csv');
const groupRows = await readCsv('data/template/account.tax.group-lu.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-lu.csv');
const tagRows = await readCsv('data/account.account.tag.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translations(r, 'name'),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
}));

const accountTags = tagRows.map((r) => ({
  // The CSV id has no module prefix; module data is loaded as l10n_lu.<id>,
  // which is how account.account tag_ids reference it.
  xmlid: (r['id'] as string).includes('.') ? (r['id'] as string) : `l10n_lu.${r['id']}`,
  name: r['name'] ?? '',
  applicability: r['applicability'] ?? '',
  countryCode: countryCodeOf(r['country_id/id'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translations(r, 'name'),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] as string,
  // The CSV always sets sequence; Odoo's Integer default would be 0.
  sequence: intOf(r['sequence'] ?? '', 0),
  name: translations(r, 'name'),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    sequence: intOf(top['sequence'] ?? '', 0),
    description: top['description'] ? translations(top, 'description') : null,
    invoiceLabel: top['invoice_label'] ? translations(top, 'invoice_label') : null,
    name: translations(top, 'name'),
    // Exact CSV decimal text; null when the column is empty (Odoo default 0.0).
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    active: boolOf(top['active'] ?? ''),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    ublCiiTaxCategoryCode: top['ubl_cii_tax_category_code'] || null,
    ublCiiTaxExemptionReasonCode: top['ubl_cii_tax_exemption_reason_code'] || null,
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

const taxTagNames = [
  ...new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames))),
].sort();

const counts = {
  accountRows: accounts.length,
  accountTags: accountTags.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  taxTagLinks: taxes.reduce(
    (n, t) => n + t.repartitionLines.reduce((m, l) => m + l.tagNames.length, 0),
    0,
  ),
  distinctTaxTagNames: taxTagNames.length,
  fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
  accountTagLinks: accounts.reduce((n, a) => n + a.tagXmlids.length, 0),
};

const expected: Partial<Record<keyof typeof counts, number>> = {
  accountRows: 746,
  accountTags: 60,
  taxGroups: 12,
  fiscalPositions: 5,
  taxes: 199,
  repartitionLines: 1006,
  taxTagLinks: 838,
  distinctTaxTagNames: 104,
  fiscalPositionLinks: 271,
  originalTaxLinks: 127,
  accountTagLinks: 152,
};
for (const key of Object.keys(counts) as (keyof typeof counts)[]) {
  const want = expected[key];
  if (want !== undefined && counts[key] !== want) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${want}`);
  }
}

const accountIds = new Set(accounts.map((a) => a.xmlid));
const groupIds = new Set(taxGroups.map((g) => g.xmlid));
const fpIds = new Set(fiscalPositions.map((f) => f.xmlid));
const taxIds = new Set(taxes.map((t) => t.xmlid));
const tagIds = new Set(accountTags.map((t) => t.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupIds.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpIds.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxIds.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountIds.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const account of accounts) {
  for (const tag of account.tagXmlids) {
    if (!tagIds.has(tag)) throw new Error(`dangling account tag: ${account.xmlid} -> ${tag}`);
  }
}
if (accountIds.size !== accounts.length) throw new Error('duplicate account xmlid');
if (taxIds.size !== taxes.length) throw new Error('duplicate tax xmlid');

const bundle = {
  provenance: {
    module: 'l10n_lu',
    template: 'lu',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-lu.csv',
      'data/template/account.tax-lu.csv',
      'data/template/account.tax.group-lu.csv',
      'data/template/account.fiscal.position-lu.csv',
      'data/account.account.tag.csv',
    ],
  },
  counts,
  accounts,
  accountTags,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
