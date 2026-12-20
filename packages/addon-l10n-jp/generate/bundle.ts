/**
 * One-off generator for the Japan (l10n_jp) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_jp template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-jp/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_jp/data/template/account.account-jp.csv
 *   addons/l10n_jp/data/template/account.depreciation.model-jp.csv
 *   addons/l10n_jp/data/template/account.fiscal.position-jp.csv
 *   addons/l10n_jp/data/template/account.tax-jp.csv
 *   addons/l10n_jp/data/template/account.tax.group-jp.csv
 *   addons/l10n_jp/data/account.account.tag.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py): empty values are skipped and a
 * "/" column path starts a new one2many row. The generator asserts every
 * expected count and every cross reference, and fails loudly on drift.
 */
import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const repoRoot = `${import.meta.dir}/../../..`;
// The pinned reference checkout sits next to the repository in the canonical
// layout; JP_ODOO_OLD lets a worktree elsewhere point at it.
const odooOld = process.env['JP_ODOO_OLD'] ?? `${repoRoot}/../odoo-old`;
const l10nDir = `${odooOld}/addons/l10n_jp`;
const outFile = `${import.meta.dir}/../lib/bundle.json`;

async function readText(relPath: string): Promise<string> {
  return Bun.file(`${l10nDir}/${relPath}`).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** account.chart.template._parse_csv one2many handling for the tax CSV. */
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

const taxRows = await readCsv('data/template/account.tax-jp.csv');
const groupRows = await readCsv('data/template/account.tax.group-jp.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-jp.csv');
const accountRows = await readCsv('data/template/account.account-jp.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-jp.csv');
const tagRows = await readCsv('data/account.account.tag.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@ja_JP'] ?? ''),
    description: top['description']
      ? translated(top['description'], top['description@ja_JP'] ?? '')
      : null,
    invoiceLabel: top['invoice_label']
      ? translated(top['invoice_label'], top['invoice_label@ja_JP'] ?? '')
      : null,
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    amountType: top['amount_type'] || 'percent',
    amount: top['amount'] || null,
    taxGroupXmlid: top['tax_group_id'] || null,
    active: boolOf(top['active'] ?? ''),
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    isBaseAffected: boolOf(top['is_base_affected'] ?? '') ?? true,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] || '100',
      accountXmlid: line['account_id'] || null,
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
    })),
  };
});

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  code: r['code'] || null,
  name: translated(r['name'] ?? '', r['name@ja_JP'] ?? ''),
  description: r['description'] ? translated(r['description'], r['description@ja_JP'] ?? '') : null,
  accountType: r['account_type'] ?? '',
  parentXmlid: r['parent_id'] || null,
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  reconcile: boolOf(r['reconcile'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

const accountTags = tagRows.map((r) => ({
  // account.account.tag.csv ids are module-local; account rows reference the
  // full xmlid (`l10n_jp.account_tag_...`), so the bundle stores the full form.
  xmlid: `l10n_jp.${r['id']}`,
  name: translated(r['name'] ?? '', r['name@ja_JP'] ?? ''),
  applicability: r['applicability'] ?? '',
  countryCode: countryCodeOf(r['country_id/id'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@ja_JP'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'JP',
  sequence: Number(r['sequence'] ?? '0'),
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@ja_JP'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'],
  method: r['method'] ?? '',
  methodNumber: Number(r['method_number'] ?? '0'),
  methodPeriod: Number(r['method_period'] ?? '0'),
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const distinctTagNames = new Set<string>();
for (const tax of taxes)
  for (const line of tax.repartitionLines)
    for (const tag of line.tagNames) distinctTagNames.add(tag);

const counts = {
  accountRows: accounts.length,
  accountTags: accountTags.length,
  depreciationModels: depreciationModels.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  distinctTagNames: distinctTagNames.size,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 212,
  accountTags: 4,
  depreciationModels: 38,
  taxGroups: 5,
  fiscalPositions: 3,
  taxes: 55,
  repartitionLines: 270,
  distinctTagNames: 61,
  fiscalPositionLinks: 58,
  originalTaxLinks: 38,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (expected[key] !== -1 && counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const tagXmlids = new Set(accountTags.map((t) => t.xmlid));
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const fpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const taxSet = new Set(taxXmlids);
const depreciationXmlids = new Set(depreciationModels.map((d) => d.xmlid));
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
if (taxSet.size !== taxes.length) throw new Error('duplicate tax xmlid');
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
  for (const tag of account.tagXmlids) {
    if (!tagXmlids.has(tag))
      throw new Error(`dangling account tag_ids: ${account.xmlid} -> ${tag}`);
  }
  if (account.depreciationModelXmlid && !depreciationXmlids.has(account.depreciationModelXmlid)) {
    throw new Error(`dangling depreciation_model_id: ${account.xmlid}`);
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const other of tax.originalTaxXmlids) {
    if (!taxSet.has(other)) throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${other}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_jp',
    template: 'jp',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-jp.csv',
      'data/template/account.depreciation.model-jp.csv',
      'data/template/account.fiscal.position-jp.csv',
      'data/template/account.tax-jp.csv',
      'data/template/account.tax.group-jp.csv',
      'data/account.account.tag.csv',
    ],
  },
  counts,
  accounts,
  accountTags,
  taxGroups,
  fiscalPositions,
  depreciationModels,
  taxes,
  tagNames: [...distinctTagNames].sort(),
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
