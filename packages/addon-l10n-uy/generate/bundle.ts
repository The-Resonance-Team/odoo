/**
 * One-off generator for the Uruguay (l10n_uy) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_uy template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-uy/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee, addons/l10n_uy):
 *   data/template/account.account-uy.csv
 *   data/template/account.depreciation.model-uy.csv
 *   data/template/account.fiscal.position-uy.csv
 *   data/template/account.tax-uy.csv
 *   data/template/account.tax.group-uy.csv
 *   data/l10n_latam.document.type.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1398): empty cells are
 * skipped, `field@lang` translation cells are kept verbatim, and a CSV row
 * with an empty id continues the previous record (its `/`-path cells append a
 * new sub-record). Counts are asserted so drift fails loudly.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, intOf, splitList, translated } from './values';

const odooOld = process.env.ODOO_OLD;
if (!odooOld) {
  throw new Error('set ODOO_OLD to the pinned odoo-old checkout');
}
const l10nDir = resolve(odooOld, 'addons/l10n_uy');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

interface ParsedSub {
  fields: Record<string, string>;
}

interface ParsedTax {
  top: Record<string, string>;
  sub: ParsedSub[];
}

/** Group continuation rows under the last tax id, one sub-record per path block. */
function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, sub: [] });
      const rec = res.get(lastId);
      if (rec) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/') || key.includes('@')) continue;
          rec.top[key] = value;
        }
      }
    }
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
        rec.sub.push({ fields: {} });
      }
      const sub = rec.sub[rec.sub.length - 1];
      if (sub) sub.fields[fname] = value;
    }
  }
  return res;
}

const accountRows = await readCsv('data/template/account.account-uy.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-uy.csv');
const fiscalPositionRows = await readCsv('data/template/account.fiscal.position-uy.csv');
const taxRows = await readCsv('data/template/account.tax-uy.csv');
const taxGroupRows = await readCsv('data/template/account.tax.group-uy.csv');
const documentTypeRows = await readCsv('data/l10n_latam.document.type.csv');

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@es'] ?? '', 'es'),
  code: r['code'] ?? '',
  description:
    r['description'] || r['description@es']
      ? translated(r['description'] ?? '', r['description@es'] ?? '', 'es')
      : null,
  accountType: r['account_type'] ?? '',
  taxXmlids: splitList(r['tax_ids'] ?? '', ','),
  reconcile: boolOf(r['reconcile'] ?? ''),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'] as string,
  method: r['method'] ?? '',
  methodNumber: intOf(r['method_number'] ?? ''),
  methodPeriod: intOf(r['method_period'] ?? ''),
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const fiscalPositions = fiscalPositionRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', '', 'es'),
  autoApply: boolOf(r['auto_apply'] ?? ''),
  sequence: intOf(r['sequence'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const taxGroups = taxGroupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@es'] ?? '', 'es'),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'UY',
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);
const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed tax ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', '', 'es'),
    description: top['description']
      ? translated(top['description'], top['description@es'] ?? '', 'es')
      : null,
    invoiceLabel: top['invoice_label']
      ? translated(top['invoice_label'], top['invoice_label@es'] ?? '', 'es')
      : null,
    taxCategory: top['l10n_uy_tax_category'] || null,
    amount: top['amount'] || null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    priceIncludeOverride: top['price_include_override'] || null,
    repartitionLines: rec.sub.map((line) => ({
      repartitionType: line.fields['repartition_type'] ?? '',
      documentType: line.fields['document_type'] ?? '',
      tagNames: splitList(line.fields['tag_ids'] ?? '', '||'),
      accountXmlid: line.fields['account_id'] || null,
    })),
  };
});

const documentTypes = documentTypeRows.map((r) => ({
  xmlid: r['id'] as string,
  code: r['code'] ?? '',
  name: translated(r['name'] ?? '', r['name@es_419'] ?? '', 'es_419'),
  internalType: r['internal_type'] || null,
  docCodePrefix: r['doc_code_prefix'] || null,
  countryCode: countryCodeOf(r['country_id/id'] ?? '') ?? 'UY',
}));

const tagNames: string[] = [];
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const tag of line.tagNames) {
      if (!tagNames.includes(tag)) tagNames.push(tag);
    }
  }
}

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  depreciationModels: depreciationModels.length,
  documentTypes: documentTypes.length,
};
const expected: Record<keyof typeof counts, number> = {
  accountRows: 167,
  taxGroups: 4,
  fiscalPositions: 2,
  taxes: 12,
  repartitionLines: 48,
  tagNames: 18,
  depreciationModels: 5,
  documentTypes: 51,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownAccounts = new Set(accounts.map((a) => a.xmlid));
const knownTaxes = new Set(taxes.map((t) => t.xmlid));
const knownGroups = new Set(taxGroups.map((g) => g.xmlid));
const knownPositions = new Set(fiscalPositions.map((f) => f.xmlid));
const knownDepreciation = new Set(depreciationModels.map((d) => d.xmlid));
for (const account of accounts) {
  if (account.depreciationModelXmlid && !knownDepreciation.has(account.depreciationModelXmlid)) {
    throw new Error(`dangling depreciation model: ${account.xmlid}`);
  }
  for (const tax of account.taxXmlids) {
    if (!knownTaxes.has(tax)) throw new Error(`dangling tax_ids: ${account.xmlid} -> ${tax}`);
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroups.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid}`);
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!knownPositions.has(position)) throw new Error(`dangling fiscal position: ${tax.xmlid}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxes.has(original)) throw new Error(`dangling original_tax_ids: ${tax.xmlid}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccounts.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_uy',
    template: 'uy',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-uy.csv',
      'data/template/account.depreciation.model-uy.csv',
      'data/template/account.fiscal.position-uy.csv',
      'data/template/account.tax-uy.csv',
      'data/template/account.tax.group-uy.csv',
      'data/l10n_latam.document.type.csv',
    ],
  },
  counts,
  accounts,
  depreciationModels,
  fiscalPositions,
  taxGroups,
  taxes,
  documentTypes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
