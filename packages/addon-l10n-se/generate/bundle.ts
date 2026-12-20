/**
 * One-off generator for the Sweden (l10n_se) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_se template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-se/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_se/data/template/account.account-se.csv
 *   addons/l10n_se/data/template/account.account-se_K2.csv
 *   addons/l10n_se/data/template/account.account-se_K3.csv
 *   addons/l10n_se/data/template/account.tax-se.csv
 *   addons/l10n_se/data/template/account.tax.group-se.csv (K2/K3 repeat it)
 *   addons/l10n_se/data/template/account.fiscal.position-se.csv
 *   addons/l10n_se/data/account.account.tag.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, a row with an id starts (or extends) a record, and each
 * `one2many_field/column` value on a row creates one sub-record and fills it.
 * Many2many strings are comma separated (chart_template.py:654-657), except
 * tax repartition tag_ids which use '||' (chart_template.py:33).
 *
 * The generator asserts every expected count and fails loudly on drift.
 * The emitted JSON is repo-formatted: run `bun fmt` after regenerating.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { generateTaxes } from './taxes';
import { boolOf, countryCodeOf, splitList, translatedOf } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
// The pinned Odoo checkout normally sits next to the repo; ODOO_OLD_DIR lets
// a machine with a different checkout location run the generator.
const odooOldDir = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOldDir, 'addons/l10n_se');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const ODOO_COMMIT = '67611077d3ee';

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

const ACCOUNT_FILES = ['se', 'se_K2', 'se_K3'] as const;

type AccountVariant = (typeof ACCOUNT_FILES)[number];

interface AccountRow {
  xmlid: string;
  code: string;
  name: ReturnType<typeof translatedOf>;
  accountType: string;
  tagXmlids: readonly string[];
  reconcile: boolean | null;
  nonTrade: boolean | null;
}

const mapAccountRows = (rows: Record<string, string>[]): AccountRow[] =>
  rows.map((r) => ({
    xmlid: r['id'] ?? '',
    code: r['code'] ?? '',
    name: translatedOf(r, 'name'),
    accountType: r['account_type'] ?? '',
    tagXmlids: splitList(r['tag_ids'] ?? '', ','),
    reconcile: boolOf(r['reconcile'] ?? ''),
    nonTrade: boolOf(r['non_trade'] ?? ''),
  }));

const accounts = Object.fromEntries(
  await Promise.all(
    ACCOUNT_FILES.map(async (variant) => {
      const rows = await readCsv(`data/template/account.account-${variant}.csv`);
      return [variant, mapAccountRows(rows)] as const;
    }),
  ),
) as Record<AccountVariant, AccountRow[]>;

const tagRows = await readCsv('data/account.account.tag.csv');
const accountTags = tagRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translatedOf(r, 'name'),
  applicability: r['applicability'] ?? '',
}));

const groupRows = await readCsv('data/template/account.tax.group-se.csv');
const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translatedOf(r, 'name'),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'SE',
  posReceiptLabel: r['pos_receipt_label'] || null,
}));

interface ParsedFiscalPosition {
  top: Record<string, string>;
  accountMappings: { sourceXmlid: string; destinationXmlid: string }[];
}
const fpRows = await readCsv('data/template/account.fiscal.position-se.csv');
const parsedPositions = new Map<string, ParsedFiscalPosition>();
let lastPositionId = '';
for (const row of fpRows) {
  if (row['id']) {
    lastPositionId = row['id'];
    if (!parsedPositions.has(lastPositionId)) {
      parsedPositions.set(lastPositionId, { top: {}, accountMappings: [] });
    }
    const record = parsedPositions.get(lastPositionId);
    if (record) {
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        record.top[key] = value;
      }
    }
  }
  const record = parsedPositions.get(lastPositionId);
  if (!record) continue;
  const source = row['account_ids/account_src_id'] ?? '';
  const destination = row['account_ids/account_dest_id'] ?? '';
  if (source || destination)
    record.accountMappings.push({ sourceXmlid: source, destinationXmlid: destination });
}
const fiscalPositions = [...parsedPositions].map(([xmlid, record]) => ({
  xmlid,
  name: translatedOf(record.top, 'name'),
  autoApply: boolOf(record.top['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(record.top['country_id'] ?? ''),
  vatRequired: boolOf(record.top['vat_required'] ?? ''),
  sequence: Number(record.top['sequence'] ?? '0'),
  countryGroupXmlid: record.top['country_group_id'] || null,
  accountMappings: record.accountMappings,
}));

const taxes = generateTaxes(await readCsv('data/template/account.tax-se.csv'));

const counts = {
  accountsSe: accounts.se.length,
  accountsSeK2: accounts.se_K2.length,
  accountsSeK3: accounts.se_K3.length,
  accountTags: accountTags.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountMappings: fiscalPositions.reduce((n, p) => n + p.accountMappings.length, 0),
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  repartitionTagNames: taxes.reduce(
    (n, t) => n + t.repartitionLines.reduce((m, l) => m + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
};

// Placeholder values are filled in from the first run, then pinned: a source
// change makes the generator fail instead of silently emitting new data.
const expected: Record<keyof typeof counts, number> = {
  accountsSe: 332,
  accountsSeK2: 856,
  accountsSeK3: 26,
  accountTags: 41,
  taxGroups: 4,
  fiscalPositions: 4,
  fiscalPositionAccountMappings: 16,
  taxes: 35,
  percentTaxes: 35,
  groupTaxes: 0,
  repartitionLines: 176,
  repartitionTagNames: 150,
  fiscalPositionLinks: 47,
  originalTaxLinks: 24,
};
const drift = (Object.keys(counts) as (keyof typeof counts)[]).filter(
  (key) => expected[key] !== -1 && counts[key] !== expected[key],
);
if (drift.length > 0) {
  throw new Error(
    drift
      .map((key) => `count drift: ${key} = ${counts[key]}, expected ${expected[key]}`)
      .join('\n'),
  );
}

const accountXmlids = new Set(Object.values(accounts).flatMap((rows) => rows.map((r) => r.xmlid)));
const taxXmlids = new Set(taxes.map((t) => t.xmlid));
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const positionXmlids = new Set(fiscalPositions.map((p) => p.xmlid));
for (const variant of ACCOUNT_FILES) {
  for (const row of accounts[variant]) {
    for (const tag of row.tagXmlids) {
      if (!tag.startsWith('l10n_se.')) throw new Error(`unexpected account tag ${tag}`);
    }
  }
}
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
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
if (taxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');
if (groupXmlids.size !== taxGroups.length) throw new Error('duplicate tax group xmlid');
if (positionXmlids.size !== fiscalPositions.length)
  throw new Error('duplicate fiscal position xmlid');

const bundle = {
  provenance: {
    module: 'l10n_se',
    odooCommit: ODOO_COMMIT,
    accountFiles: ACCOUNT_FILES.map((v) => `data/template/account.account-${v}.csv`),
    taxFile: 'data/template/account.tax-se.csv',
    taxGroupFile: 'data/template/account.tax.group-se.csv',
    fiscalPositionFile: 'data/template/account.fiscal.position-se.csv',
    accountTagFile: 'data/account.account.tag.csv',
  },
  counts,
  accountTags,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
