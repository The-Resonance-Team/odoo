/**
 * One-off generator for the Belgium chart data bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_be template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-be/generate/bundle.ts
 *
 * ODOO_OLD defaults to ../odoo-old next to this repository.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_be/data/template/account.account-be.csv
 *   addons/l10n_be/data/template/account.account-be_comp.csv
 *   addons/l10n_be/data/template/account.account-be_asso.csv
 *   addons/l10n_be/data/template/account.tax.group-be.csv
 *   addons/l10n_be/data/template/account.tax-be.csv
 *   addons/l10n_be/data/template/account.fiscal.position-be.csv
 *   addons/l10n_be/data/template/account.depreciation.model-be.csv
 *
 * Parsing mirrors account.chart.template._parse_csv; see chart-data.ts.
 * Every expected count is asserted so drift fails loudly.
 */
import { resolve } from 'node:path';

import { accountsOf, depreciationModelsOf, fiscalPositionsOf, taxesOf } from './chart-data';
import { parseCsv, toObjects } from './csv';
import { countryCodeOf, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_be');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(l10nDir, relPath)).text()));
}

const accountsBe = accountsOf(await readCsv('data/template/account.account-be.csv'));
const accountsBeComp = accountsOf(await readCsv('data/template/account.account-be_comp.csv'));
const accountsBeAsso = accountsOf(await readCsv('data/template/account.account-be_asso.csv'));
const taxGroups = (await readCsv('data/template/account.tax.group-be.csv')).map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row, 'name'),
  countryCode: countryCodeOf(row['country_id'] ?? ''),
  posReceiptLabel: row['pos_receipt_label'] || null,
}));
const taxes = taxesOf(await readCsv('data/template/account.tax-be.csv'));
const fiscalPositions = fiscalPositionsOf(
  await readCsv('data/template/account.fiscal.position-be.csv'),
);
const depreciationModels = depreciationModelsOf(
  await readCsv('data/template/account.depreciation.model-be.csv'),
);

// A child template (be_comp/be_asso) reloads its parent 'be' first, so the same
// xmlid may appear in two arrays (Odoo overwrites the parent value); within one
// template array an xmlid is unique.
for (const [template, rows] of Object.entries({
  be: accountsBe,
  be_comp: accountsBeComp,
  be_asso: accountsBeAsso,
})) {
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.xmlid))
      throw new Error(`duplicate account xmlid in ${template}: ${row.xmlid}`);
    seen.add(row.xmlid);
  }
}

// Cross-file references: a template default or tax line never dangles.
const accountXmlids = new Set(
  [...accountsBe, ...accountsBeComp, ...accountsBeAsso].map((row) => row.xmlid),
);
const taxXmlids = new Set(taxes.map((row) => row.xmlid));
const groupXmlids = new Set(taxGroups.map((row) => row.xmlid));
const positionXmlids = new Set(fiscalPositions.map((row) => row.xmlid));
const depreciationXmlids = new Set(depreciationModels.map((row) => row.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!positionXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlids.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const account of [...accountsBe, ...accountsBeComp, ...accountsBeAsso]) {
  for (const tax of account.taxXmlids) {
    if (!taxXmlids.has(tax))
      throw new Error(`dangling account tax_ids: ${account.xmlid} -> ${tax}`);
  }
  if (account.depreciationModelXmlid && !depreciationXmlids.has(account.depreciationModelXmlid)) {
    throw new Error(`dangling depreciation_model_id: ${account.xmlid}`);
  }
}
for (const position of fiscalPositions) {
  for (const mapping of position.accountMappings) {
    if (mapping.srcXmlid && !accountXmlids.has(mapping.srcXmlid)) {
      throw new Error(
        `dangling fiscal position source account: ${position.xmlid} -> ${mapping.srcXmlid}`,
      );
    }
    if (mapping.destXmlid && !accountXmlids.has(mapping.destXmlid)) {
      throw new Error(
        `dangling fiscal position destination account: ${position.xmlid} -> ${mapping.destXmlid}`,
      );
    }
  }
}

const counts = {
  accountsBe: accountsBe.length,
  accountsBeComp: accountsBeComp.length,
  accountsBeAsso: accountsBeAsso.length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  taxRepartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  taxTagReferences: taxes.reduce(
    (sum, tax) =>
      sum + tax.repartitionLines.reduce((n, line) => n + (line.tagNames?.length ?? 0), 0),
    0,
  ),
  taxesWithOriginalTaxes: taxes.filter((tax) => tax.originalTaxXmlids.length > 0).length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountMappings: fiscalPositions.reduce(
    (sum, fp) => sum + fp.accountMappings.length,
    0,
  ),
  depreciationModels: depreciationModels.length,
};

const expected: Record<keyof typeof counts, number> = {
  accountsBe: 429,
  accountsBeComp: 68,
  accountsBeAsso: 43,
  taxGroups: 4,
  taxes: 92,
  taxRepartitionLines: 452,
  taxTagReferences: 508,
  taxesWithOriginalTaxes: 47,
  fiscalPositions: 7,
  fiscalPositionAccountMappings: 6,
  depreciationModels: 6,
};
const drift = (Object.keys(expected) as (keyof typeof counts)[]).filter(
  (key) => counts[key] !== expected[key],
);
if (drift.length > 0) {
  const detail = drift
    .map((key) => `${key} = ${counts[key]} (expected ${expected[key]})`)
    .join(', ');
  throw new Error(`count drift: ${detail}`);
}

const bundle = {
  provenance: {
    module: 'l10n_be',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-be.csv',
      'data/template/account.account-be_comp.csv',
      'data/template/account.account-be_asso.csv',
      'data/template/account.tax.group-be.csv',
      'data/template/account.tax-be.csv',
      'data/template/account.fiscal.position-be.csv',
      'data/template/account.depreciation.model-be.csv',
    ],
  },
  counts,
  accounts: { be: accountsBe, beComp: accountsBeComp, beAsso: accountsBeAsso },
  taxGroups,
  taxes,
  fiscalPositions,
  depreciationModels,
};
await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
