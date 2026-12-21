/**
 * One-off generator for the Nigeria (l10n_ng) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ng template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ng/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ng/data/template/account.tax-ng.csv
 *   addons/l10n_ng/data/template/account.tax.group-ng.csv
 *   addons/l10n_ng/data/template/account.fiscal.position-ng.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): empty values are
 * skipped, integer/boolean fields are evaluated, and continuation rows with an
 * empty id extend the previous record's repartition lines.
 *
 * l10n_ng ships no account.account CSV: template_ng.py reuses the generic
 * chart of accounts and prefixes it. The tax accounts referenced by this CSV
 * (l10n_ng_tax_received, l10n_ng_tax_paid) therefore come from the generic
 * COA, not from this bundle.
 *
 * The generator asserts every expected count and fails loudly on drift.
 * Format the emitted JSON with `bun fmt` after regenerating.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ng');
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

const taxRows = await readCsv('data/template/account.tax-ng.csv');
const groupRows = await readCsv('data/template/account.tax.group-ng.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-ng.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    sequence: Number(top['sequence'] ?? '0'),
    name: translated(top['name'] ?? ''),
    description: top['description'] ? translated(top['description']) : null,
    amount: top['amount'] ?? null,
    // No amount_type column in l10n_ng: Odoo's default 'percent' applies.
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    active: boolOf(top['active'] ?? '') ?? true,
    // account.tax.tax_exigibility default is 'on_invoice' (account_tax.py:150).
    taxExigibility: top['tax_exigibility'] || 'on_invoice',
    cashBasisTransitionAccountXmlid: top['cash_basis_transition_account_id'] || null,
    priceIncludeOverride: top['price_include_override'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      // account.tax.repartition.line.factor_percent default is 100 (account_tax.py:5220).
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'NG',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] ?? '',
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const counts = {
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  taxGroups: 4,
  fiscalPositions: 2,
  taxes: 12,
  repartitionLines: 48,
  tagNames: 42,
  fiscalPositionLinks: 8,
  originalTaxLinks: 1,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownTaxXmlids = new Set(taxXmlids);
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
}
if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');

const bundle = {
  provenance: {
    module: 'l10n_ng',
    template: 'ng',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-ng.csv',
      'data/template/account.tax.group-ng.csv',
      'data/template/account.fiscal.position-ng.csv',
    ],
    accounts: 'no account.account CSV: template_ng.py reuses the generic COA',
  },
  counts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
