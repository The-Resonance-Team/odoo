/**
 * Assembles the Dutch chart bundle and checks every cross-reference.
 *
 * Sources (odoo-old @ the pinned commit, addons/l10n_nl):
 *   data/template/account.account-nl.csv
 *   data/template/account.tax.group-nl.csv
 *   data/template/account.tax-nl.csv
 *   data/template/account.fiscal.position-nl.csv
 *   data/account_account_tag.xml
 *   data/res_country_group.xml
 */
import { normalizeNlTaxTagName } from '../lib/tax-tag-name';
import type {
  NlAccountBundleRow,
  NlAccountTagBundleRow,
  NlChartCounts,
  NlCountryGroupBundleRow,
  NlFiscalPositionBundleRow,
  NlTaxBundleRow,
  NlTaxGroupBundleRow,
} from '../lib/types';
import { parseAccounts, parseFiscalPositions, parseTaxes, parseTaxGroups } from './chart-csv';
import { parseAccountTags, parseCountryGroup } from './chart-xml';
import { parseCsv, toObjects } from './csv';
import { parseXml } from './xml';

export interface ChartProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

export interface ChartBundle {
  readonly provenance: ChartProvenance;
  readonly counts: NlChartCounts;
  readonly accounts: readonly NlAccountBundleRow[];
  readonly accountTags: readonly NlAccountTagBundleRow[];
  readonly taxGroups: readonly NlTaxGroupBundleRow[];
  readonly fiscalPositions: readonly NlFiscalPositionBundleRow[];
  readonly taxes: readonly NlTaxBundleRow[];
  readonly countryGroup: NlCountryGroupBundleRow;
}

type ReadText = (relativePath: string) => Promise<string>;

async function readCsv(read: ReadText, relativePath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await read(relativePath)));
}

function assertUnique(label: string, keys: readonly string[]): void {
  const seen = new Set<string>();
  for (const key of keys) {
    if (seen.has(key)) throw new Error(`duplicate ${label}: ${key}`);
    seen.add(key);
  }
}

function assertKnown(label: string, known: ReadonlySet<string>, key: string): void {
  if (!known.has(key)) throw new Error(`dangling ${label}: ${key}`);
}

export async function buildChartBundle(
  read: ReadText,
  provenance: ChartProvenance,
): Promise<ChartBundle> {
  const accounts = parseAccounts(await readCsv(read, 'data/template/account.account-nl.csv'));
  const accountTags = parseAccountTags(parseXml(await read('data/account_account_tag.xml')));
  const taxGroups = parseTaxGroups(await readCsv(read, 'data/template/account.tax.group-nl.csv'));
  const accountTypeByKey = new Map(accounts.map((row) => [row.key, row.accountType]));
  const taxes = parseTaxes(
    await readCsv(read, 'data/template/account.tax-nl.csv'),
    accountTypeByKey,
  );
  const fiscalPositions = parseFiscalPositions(
    await readCsv(read, 'data/template/account.fiscal.position-nl.csv'),
  );
  const countryGroup = parseCountryGroup(parseXml(await read('data/res_country_group.xml')));

  assertUnique(
    'account key',
    accounts.map((row) => row.key),
  );
  assertUnique(
    'account tag xmlid',
    accountTags.map((row) => row.xmlid),
  );
  assertUnique(
    'tax group key',
    taxGroups.map((row) => row.key),
  );
  assertUnique(
    'tax key',
    taxes.map((row) => row.key),
  );
  assertUnique(
    'fiscal position key',
    fiscalPositions.map((row) => row.key),
  );

  const accountKeys = new Set(accounts.map((row) => row.key));
  const tagXmlids = new Set(accountTags.map((row) => row.xmlid));
  const groupKeys = new Set(taxGroups.map((row) => row.key));
  const taxKeys = new Set(taxes.map((row) => row.key));
  const positionKeys = new Set(fiscalPositions.map((row) => row.key));

  for (const account of accounts) {
    for (const tag of account.tagXmlids) assertKnown('account tag', tagXmlids, tag);
  }
  for (const tax of taxes) {
    if (tax.taxGroupKey) assertKnown('tax group', groupKeys, tax.taxGroupKey);
    for (const position of tax.fiscalPositionKeys)
      assertKnown('fiscal position', positionKeys, position);
    for (const original of tax.originalTaxKeys) assertKnown('original tax', taxKeys, original);
    for (const line of tax.repartitionLines) {
      if (line.accountKey) assertKnown('repartition account', accountKeys, line.accountKey);
    }
  }
  for (const position of fiscalPositions) {
    if (position.countryGroupXmlid?.startsWith('l10n_nl.')) {
      if (position.countryGroupXmlid !== `l10n_nl.${countryGroup.key}`) {
        throw new Error(`unknown NL country group ${position.countryGroupXmlid}`);
      }
    }
    for (const mapping of position.accountMappings) {
      assertKnown('fiscal position source account', accountKeys, mapping.srcKey);
      assertKnown('fiscal position destination account', accountKeys, mapping.destKey);
    }
  }

  const taxTagNames = new Set(
    taxes.flatMap((tax) =>
      tax.repartitionLines.flatMap((line) => line.tagNames.map(normalizeNlTaxTagName)),
    ),
  );
  const counts: NlChartCounts = {
    accountRows: accounts.length,
    accountTags: accountTags.length,
    taxGroups: taxGroups.length,
    fiscalPositions: fiscalPositions.length,
    taxes: taxes.length,
    repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
    taxTagNames: taxTagNames.size,
    fiscalPositionTaxLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionKeys.length, 0),
    fiscalPositionAccountMappings: fiscalPositions.reduce(
      (sum, position) => sum + position.accountMappings.length,
      0,
    ),
  };
  return {
    provenance,
    counts,
    accounts,
    accountTags,
    taxGroups,
    fiscalPositions,
    taxes,
    countryGroup,
  };
}
