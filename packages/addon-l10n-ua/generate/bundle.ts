/**
 * One-off generator for the Ukraine (l10n_ua) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ua sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ua/generate/bundle.ts
 *
 * ODOO_OLD defaults to ../odoo-old next to this repository.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ua/data/template/account.account-ua_psbo.csv
 *   addons/l10n_ua/data/template/account.tax.group-ua_psbo.csv
 *   addons/l10n_ua/data/template/account.tax-ua_psbo.csv
 *   addons/l10n_ua/data/account_account_tag_data.xml
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400). The generator asserts
 * every expected count and cross-reference, fails loudly on drift, and
 * formats the output with the repository formatter.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { parseAccountTags, parseAccounts, parseTaxGroups, parseTaxes } from './records';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ua');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const ODOO_COMMIT = '67611077d3ee';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

function headerOf(rows: readonly Record<string, string>[], expected: readonly string[]): void {
  const actual = Object.keys(rows[0] ?? {});
  assert(actual.join(',') === expected.join(','), `unexpected CSV header: ${actual.join(',')}`);
}

// --- accounts -------------------------------------------------------------

const accountRows = await readCsv('data/template/account.account-ua_psbo.csv');
headerOf(accountRows, [
  'id',
  'parent_id',
  'active',
  'code',
  'name',
  'account_type',
  'reconcile',
  'tag_ids',
  'name@uk_UA',
]);
const accounts = parseAccounts(accountRows);
assert(accounts.length === 383, `expected 383 account rows, got ${accounts.length}`);
const accountIds = new Set(accounts.map((row) => row.xmlid));
assert(accountIds.size === accounts.length, 'duplicate account xmlid');
for (const row of accounts) {
  if (row.parentXmlid) {
    assert(accountIds.has(row.parentXmlid), `${row.xmlid}: missing parent ${row.parentXmlid}`);
  }
}
const accountGroups = accounts.filter((row) => row.active === false);
const activeAccounts = accounts.filter((row) => row.active === true);
assert(
  accounts.every((row) => row.active !== null),
  'every account row declares active',
);
assert(accountGroups.length === 51, `expected 51 account groups, got ${accountGroups.length}`);
assert(activeAccounts.length === 332, `expected 332 active accounts, got ${activeAccounts.length}`);
assert(new Set(activeAccounts.map((row) => row.code)).size === 332, 'active codes are unique');

// --- tax groups -----------------------------------------------------------

const groupRows = await readCsv('data/template/account.tax.group-ua_psbo.csv');
headerOf(groupRows, ['id', 'name', 'country_id', 'name@uk_UA']);
const taxGroups = parseTaxGroups(groupRows);
assert(taxGroups.length === 7, `expected 7 tax groups, got ${taxGroups.length}`);
assert(
  taxGroups.every((group) => group.countryCode === 'UA'),
  'every tax group belongs to UA (base.ua)',
);

// --- taxes ----------------------------------------------------------------

const taxRows = await readCsv('data/template/account.tax-ua_psbo.csv');
const taxes = parseTaxes(taxRows);
const taxXmlids = taxes.map((tax) => tax.xmlid);
assert(taxes.length === 13, `expected 13 taxes, got ${taxes.length}`);
const repartitionLines = taxes.flatMap((tax) => tax.repartitionLines);
assert(
  repartitionLines.length === 48,
  `expected 48 repartition lines, got ${repartitionLines.length}`,
);
assert(
  taxes.filter((tax) => tax.repartitionLines.length === 0).length === 1,
  'one tax has no lines',
);

// --- account tag (VAT) ----------------------------------------------------

const accountTags = parseAccountTags(await readText('data/account_account_tag_data.xml'));
const tagXmlids = new Set(accountTags.map((tag) => tag.xmlid));
for (const account of accounts) {
  for (const tag of account.tagXmlids) {
    assert(tagXmlids.has(tag), `${account.xmlid}: unknown account tag ${tag}`);
  }
}
const accountTagLinks = accounts.reduce((n, row) => n + row.tagXmlids.length, 0);
assert(accountTagLinks === 1, `expected 1 account tag link, got ${accountTagLinks}`);

// --- cross-references -----------------------------------------------------

const groupIds = new Set(taxGroups.map((group) => group.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid) {
    assert(groupIds.has(tax.taxGroupXmlid), `${tax.xmlid}: unknown tax group`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid) {
      assert(
        accountIds.has(line.accountXmlid),
        `${tax.xmlid}: unknown account ${line.accountXmlid}`,
      );
    }
  }
}

// Every target of models/template_ua_psbo.py must be a bundle row.
const templatePy = await readText('models/template_ua_psbo.py');
const templateAccountRefs = new Set(
  [...templatePy.matchAll(/'(ua_psbp_\d+)'/g)].map((match) => match[1] as string),
);
for (const xmlid of templateAccountRefs) {
  assert(accountIds.has(xmlid), `template default references unknown account ${xmlid}`);
}
const templateTaxRefs = new Set(
  [...templatePy.matchAll(/'((?:sale|purchase)_tax_template_vat\d+_psbo)'/g)].map(
    (match) => match[1] as string,
  ),
);
for (const xmlid of templateTaxRefs) {
  assert(taxXmlids.includes(xmlid), `template default references unknown tax ${xmlid}`);
}
assert(templatePy.includes("'base.ua'"), 'template default no longer references base.ua');

// --- output ---------------------------------------------------------------

const bundle = {
  provenance: {
    odooCommit: ODOO_COMMIT,
    sources: [
      'addons/l10n_ua/data/template/account.account-ua_psbo.csv',
      'addons/l10n_ua/data/template/account.tax.group-ua_psbo.csv',
      'addons/l10n_ua/data/template/account.tax-ua_psbo.csv',
      'addons/l10n_ua/data/account_account_tag_data.xml',
    ],
    templateDefaults: 'addons/l10n_ua/models/template_ua_psbo.py',
  },
  counts: {
    accountRows: accounts.length,
    accountGroups: accountGroups.length,
    activeAccounts: activeAccounts.length,
    taxGroups: taxGroups.length,
    taxes: taxes.length,
    taxesWithRepartition: taxes.filter((tax) => tax.repartitionLines.length > 0).length,
    repartitionLines: repartitionLines.length,
    accountTags: accountTags.length,
    accountTagLinks,
  },
  accounts,
  taxGroups,
  taxes,
  accountTags,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
const formatted = Bun.spawnSync({
  cmd: ['bun', 'fmt', outFile],
  stdout: 'ignore',
  stderr: 'inherit',
});
assert(formatted.exitCode === 0, 'bun fmt failed on the generated bundle');
process.stdout.write(
  `wrote ${outFile}: ${accounts.length} accounts (${accountGroups.length} groups), ` +
    `${taxGroups.length} tax groups, ${taxes.length} taxes, ${repartitionLines.length} lines, ` +
    `${accountTags.length} account tag\n`,
);
