/**
 * One-off generator for the Uganda (l10n_ug) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ug template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ug/generate/bundle.ts
 *
 * The emitted JSON is formatted afterwards with `bun fmt` (repo formatter).
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ug/data/template/account.account-ug.csv
 *   addons/l10n_ug/data/template/account.tax.group-ug.csv
 *   addons/l10n_ug/data/template/account.fiscal.position-ug.csv
 *   addons/l10n_ug/data/template/account.tax-ug.csv
 *   addons/l10n_ug/data/account_tax_report_data.xml (counts only)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty cells are
 * skipped, a top-level cell is kept only when the model has that field, and
 * every '/'-path cell creates one sub-record per path per CSV row and fills
 * its fields. Odoo then coerces the model's boolean/int/float fields with
 * ast.literal_eval; this bundle keeps exact decimal text instead of floats
 * (like the other localization bundles) and records booleans as booleans.
 *
 * The l10n_ug template declares no parent template and its CSVs set no
 * 'active' account column, no parent_id, no depreciation_model_id and no
 * account tag_ids. The generator asserts those absences rather than
 * inventing values.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env['ODOO_OLD'] ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ug');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

interface ParsedTax {
  readonly top: Record<string, string>;
  readonly repartition: Record<string, string>[];
}

/** _parse_csv for one CSV: field rows, continuation rows and '/'-paths. */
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
        if (key.includes('@')) throw new Error(`unexpected translated CSV column ${key}`);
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

const taxRows = await readCsv('data/template/account.tax-ug.csv');
const groupRows = await readCsv('data/template/account.tax.group-ug.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-ug.csv');
const accountRows = await readCsv('data/template/account.account-ug.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

// The l10n_ug template declares no parent, so only the 'ug' CSV files load.
const templateUg = await readText('models/template_ug.py');
if (!/def _get_ug_template_data[\s\S]*?return \{\}/.test(templateUg)) {
  throw new Error('template_ug.py no longer returns an empty template data dict');
}
if (/l10n_ug\w*_parent|['"]parent['"]\s*:/.test(templateUg)) {
  throw new Error('template_ug.py declares a parent template; the bundle must follow it');
}

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', ''),
    description: top['description'] ? translated(top['description'], '') : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    // Exact CSV decimal text; the ORM converts it to float.
    amount: top['amount'] ?? null,
    // No amount_type column: Odoo's percent default applies.
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    // No active column on some rows means Odoo's default True.
    active: boolOf(top['active'] ?? '') ?? true,
    // account.tax.sequence default 10 (account_tax.py:31); the CSV has no column.
    sequence: Number(top['sequence'] ?? '10'),
    includeBaseAmount: false,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      // account.tax.repartition.line.factor_percent default 100.
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? '',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  // The CSV has no sequence column; Integer stores unset as 0
  // (odoo/orm/fields_numeric.py:32-33).
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  active: boolOf(r['active'] ?? '') ?? true,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

for (const r of accountRows) {
  for (const column of ['active', 'parent_id', 'depreciation_model_id']) {
    if (r[column]) throw new Error(`account CSV now sets ${column}; the bundle must carry it`);
  }
  if (r['tag_ids']) throw new Error('account CSV now sets tag_ids; the bundle must carry it');
}

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  code: r['code'] || null,
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  // Columns absent from the CSV: Odoo model defaults apply (active True).
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
}));

const reportXml = await readText('data/account_tax_report_data.xml');
const reportCounts = {
  reports: (reportXml.match(/model="account\.report"/g) ?? []).length,
  columns: (reportXml.match(/model="account\.report\.column"/g) ?? []).length,
  lines: (reportXml.match(/model="account\.report\.line"/g) ?? []).length,
  expressions: (reportXml.match(/model="account\.report\.expression"/g) ?? []).length,
};

const tagReferences = taxes.reduce(
  (n, t) => n + t.repartitionLines.reduce((m, l) => m + l.tagNames.length, 0),
  0,
);

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  saleTaxes: taxes.filter((t) => t.typeTaxUse === 'sale').length,
  purchaseTaxes: taxes.filter((t) => t.typeTaxUse === 'purchase').length,
  activeTaxes: taxes.filter((t) => t.active).length,
  inactiveTaxes: taxes.filter((t) => !t.active).length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  tagReferences,
  distinctTagNames: new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames)))
    .size,
  fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
  reportColumns: reportCounts.columns,
  reportLines: reportCounts.lines,
  reportExpressions: reportCounts.expressions,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 124,
  taxGroups: 1,
  fiscalPositions: 2,
  taxes: 18,
  saleTaxes: 9,
  purchaseTaxes: 9,
  activeTaxes: 12,
  inactiveTaxes: 6,
  repartitionLines: 80,
  tagReferences: 64,
  distinctTagNames: 32,
  fiscalPositionLinks: 18,
  originalTaxLinks: 12,
  reportColumns: 4,
  reportLines: 42,
  reportExpressions: 62,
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
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');

const bundle = {
  provenance: {
    module: 'l10n_ug',
    template: 'ug',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-ug.csv',
      'data/template/account.tax.group-ug.csv',
      'data/template/account.fiscal.position-ug.csv',
      'data/template/account.tax-ug.csv',
    ],
    reportXml: 'data/account_tax_report_data.xml (structure generated into report-bundle.json)',
  },
  counts,
  reportCounts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
