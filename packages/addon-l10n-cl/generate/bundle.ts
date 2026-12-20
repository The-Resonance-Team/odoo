/**
 * One-off generator for the Chile (l10n_cl) pure-behavior bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_cl sources and emits
 * lib/bundle.json and lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-cl/generate/bundle.ts
 *
 * ODOO_OLD_DIR defaults to <repo>/../odoo-old and must contain addons/l10n_cl.
 * The generated files are deployment data: nothing reads odoo-old at runtime.
 */
import { resolve } from 'node:path';

import {
  loadAccountTags,
  loadCountryCustoms,
  loadCurrencyCodes,
  loadDocumentTypes,
  loadUomSiiCodes,
} from './base-data';
import { loadChartData, readText } from './chart';
import { loadReport } from './report';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env['ODOO_OLD_DIR'] ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_cl');
const libDir = resolve(import.meta.dir, '../lib');

const chart = await loadChartData(l10nDir);
const documentTypes = await loadDocumentTypes(l10nDir);
const accountTags = await loadAccountTags(l10nDir);
const uomSiiCodes = await loadUomSiiCodes(l10nDir);
const countryCustomsCodes = await loadCountryCustoms(l10nDir);
const currencyCodes = await loadCurrencyCodes(l10nDir);
const report = loadReport(await readText(l10nDir, 'data/account_tax_report_data.xml'));

const repartitionLines = chart.taxes.flatMap((tax) => tax.repartitionLines);
const taxTagNames = [...new Set(repartitionLines.flatMap((line) => line.tagNames))].sort();

const counts = {
  accounts: chart.accounts.length,
  taxGroups: chart.taxGroups.length,
  taxes: chart.taxes.length,
  percentTaxes: chart.taxes.filter((tax) => tax.amountType === 'percent').length,
  fixedTaxes: chart.taxes.filter((tax) => tax.amountType === 'fixed').length,
  repartitionLines: repartitionLines.length,
  taxTagNames: taxTagNames.length,
  fiscalPositions: chart.fiscalPositions.length,
  fiscalPositionAccountMappings: chart.fiscalPositions.reduce(
    (sum, position) => sum + position.accountMappings.length,
    0,
  ),
  depreciationModels: chart.depreciationModels.length,
  documentTypes: documentTypes.length,
  accountTags: accountTags.length,
  reportColumns: report.columns.length,
  reportLines: report.lines.length,
  reportExpressions: report.lines.reduce((sum, line) => sum + line.expressions.length, 0),
  countryCustomsCodes: countryCustomsCodes.length,
  currencyCodes: currencyCodes.length,
  uomSiiCodes: uomSiiCodes.length,
};

const EXPECTED: Record<string, number> = {
  accounts: 211,
  taxGroups: 5,
  taxes: 27,
  percentTaxes: 25,
  fixedTaxes: 2,
  repartitionLines: 108,
  taxTagNames: 25,
  fiscalPositions: 13,
  fiscalPositionAccountMappings: 12,
  depreciationModels: 4,
  documentTypes: 58,
  accountTags: 53,
  reportColumns: 1,
  reportLines: 32,
  reportExpressions: 32,
  countryCustomsCodes: 167,
  currencyCodes: 27,
  uomSiiCodes: 6,
};
for (const [key, value] of Object.entries(EXPECTED)) {
  const actual = counts[key as keyof typeof counts];
  if (actual !== value) throw new Error(`count drift: ${key} = ${actual}, expected ${value}`);
}

const bundle = {
  provenance: {
    module: 'l10n_cl',
    template: 'cl',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-cl.csv',
      'data/template/account.tax-cl.csv',
      'data/template/account.tax.group-cl.csv',
      'data/template/account.fiscal.position-cl.csv',
      'data/template/account.depreciation.model-cl.csv',
      'data/l10n_latam.document.type.csv',
      'data/l10n_cl_chart_data.xml (account.account.tag only)',
      'data/account_tax_tags_data.xml (account.account.tag only)',
      'data/res.country.csv (customs code only)',
      'data/res.currency.csv (SII code and short name only)',
      'data/uom_data.xml (SII code only)',
    ],
    outOfScope: [
      'data/account_tax_report_data.xml loads into account.report rows (structure carried in report-bundle.json)',
      'data/res.city.csv and the base country/currency records (ORM reference data)',
      'data/res_partner.xml, data/res_country.xml, data/res_currency_data.xml, data/product_data.xml (ORM data)',
      'views/, static/, i18n/, demo/, migrations/',
    ],
  },
  counts,
  accounts: chart.accounts,
  taxGroups: chart.taxGroups,
  taxes: chart.taxes,
  fiscalPositions: chart.fiscalPositions,
  depreciationModels: chart.depreciationModels,
  documentTypes,
  accountTags,
  uomSiiCodes,
  countryCustomsCodes,
  currencyCodes,
};

await Bun.write(resolve(libDir, 'bundle.json'), `${JSON.stringify(bundle, null, 2)}\n`);
await Bun.write(resolve(libDir, 'report-bundle.json'), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(
  `wrote ${libDir}/bundle.json and report-bundle.json\n${JSON.stringify(counts, null, 2)}\n`,
);
