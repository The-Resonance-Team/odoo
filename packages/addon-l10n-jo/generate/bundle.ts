/**
 * One-off generator for the Jordan (l10n_jo) deployment bundles.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_jo sources and emits
 * lib/bundle.json (chart/tax data) and lib/report-bundle.json (GST return
 * structure). Run from the repository root:
 *
 *   bun run packages/addon-l10n-jo/generate/bundle.ts
 *
 * The odoo-old checkout is a sibling ../odoo-old of the repository; set
 * ODOO_OLD_DIR to point at another checkout.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_jo/data/template/account.account-jo_standard.csv
 *   addons/l10n_jo/data/template/account.tax.group-jo_standard.csv
 *   addons/l10n_jo/data/template/account.fiscal.position-jo_standard.csv
 *   addons/l10n_jo/data/template/account.tax-jo_standard.csv
 *   addons/l10n_jo/data/account_tax_report_data.xml
 *
 * The generator asserts every expected count and every cross-reference and
 * fails loudly on drift. Re-run it only against the pinned commit and
 * re-verify the printed counts. Its JSON output is not the repository style:
 * run `bun fmt packages/addon-l10n-jo` before committing.
 */
import { resolve } from 'node:path';

import { accountsFrom, fiscalPositionsFrom, taxGroupsFrom, taxesFrom } from './chart';
import { parseCsv, toObjects } from './csv';
import { reportFrom } from './report';
import { parseXml, recordsOf } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env['ODOO_OLD_DIR'] ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_jo');
const outDir = resolve(generatorDir, '../lib');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

function assertCounts(actual: Record<string, number>, expected: Record<string, number>): void {
  for (const key of Object.keys(expected)) {
    if (actual[key] !== expected[key]) {
      throw new Error(`count drift: ${key} = ${actual[key]}, expected ${expected[key]}`);
    }
  }
}

const accountRows = await readCsv('data/template/account.account-jo_standard.csv');
const groupRows = await readCsv('data/template/account.tax.group-jo_standard.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-jo_standard.csv');
const taxRows = await readCsv('data/template/account.tax-jo_standard.csv');

const accounts = accountsFrom(accountRows);
const taxGroups = taxGroupsFrom(groupRows);
const fiscalPositions = fiscalPositionsFrom(fpRows);
const taxes = taxesFrom(taxRows);

const chartCounts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  divisionTaxes: taxes.filter((t) => t.amountType === 'division').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagReferences: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
    0,
  ),
  distinctTagNames: new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames)))
    .size,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};
assertCounts(chartCounts, {
  accountRows: 169,
  taxGroups: 5,
  fiscalPositions: 2,
  taxes: 29,
  percentTaxes: 23,
  groupTaxes: 0,
  divisionTaxes: 6,
  repartitionLines: 116,
  tagReferences: 76,
  distinctTagNames: 38,
  fiscalPositionLinks: 30,
  originalTaxLinks: 1,
});

const accountXmlids = new Set(accounts.map((r) => r.xmlid));
const groupXmlids = new Set(taxGroups.map((r) => r.xmlid));
const fpXmlids = new Set(fiscalPositions.map((r) => r.xmlid));
const taxXmlids = new Set(taxes.map((r) => r.xmlid));
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
if (taxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const reportRoot = parseXml(await readText('data/account_tax_report_data.xml'));
const records = recordsOf(reportRoot);
const reportRecord = records.find((r) => r.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record');
const report = reportFrom(reportRecord);

const reportLineCodes = new Set(report.lines.flatMap((l) => (l.code === null ? [] : [l.code])));
const reportTagNames = new Set(
  report.lines.flatMap((l) => l.expressions.flatMap((e) => e.references.tags)),
);
const taxTagNames = new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames)));
for (const line of report.lines) {
  for (const expression of line.expressions) {
    for (const code of expression.references.lineCodes) {
      if (!reportLineCodes.has(code)) {
        throw new Error(`dangling aggregation reference: ${expression.xmlid} -> ${code}`);
      }
    }
  }
}

const reportCounts = {
  xmlRecords: records.length,
  columns: report.columns.length,
  lines: report.lines.length,
  expressions: report.lines.reduce((sum, l) => sum + l.expressions.length, 0),
};
assertCounts(reportCounts, { xmlRecords: 102, columns: 2, lines: 41, expressions: 58 });

const reportOnlyTags = [...reportTagNames].filter((tag) => !taxTagNames.has(tag)).sort();

const provenance = {
  module: 'l10n_jo',
  template: 'jo_standard',
  odooCommit: '67611077d3ee',
  sources: [
    'data/template/account.account-jo_standard.csv',
    'data/template/account.tax.group-jo_standard.csv',
    'data/template/account.fiscal.position-jo_standard.csv',
    'data/template/account.tax-jo_standard.csv',
  ],
  reportXml: 'data/account_tax_report_data.xml',
};

const chartBundle = {
  provenance,
  counts: chartCounts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};
const reportBundle = {
  provenance: {
    module: 'l10n_jo',
    odooCommit: '67611077d3ee',
    reportXml: 'data/account_tax_report_data.xml',
  },
  report,
};

await Bun.write(resolve(outDir, 'bundle.json'), `${JSON.stringify(chartBundle, null, 2)}\n`);
await Bun.write(
  resolve(outDir, 'report-bundle.json'),
  `${JSON.stringify(reportBundle, null, 2)}\n`,
);
process.stdout.write(`${JSON.stringify({ chartCounts, reportCounts, reportOnlyTags }, null, 2)}\n`);
