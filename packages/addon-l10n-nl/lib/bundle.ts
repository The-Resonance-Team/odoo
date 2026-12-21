// Dutch chart bundle surface (generated once; the package never reads
// odoo-old at runtime).
//
// Provenance: odoo-old (Odoo 20) commit 67611077d3ee, addons/l10n_nl:
//   data/template/account.account-nl.csv           (350 accounts)
//   data/template/account.tax.group-nl.csv          (3 groups)
//   data/template/account.tax-nl.csv                (31 taxes, 144 repartition lines)
//   data/template/account.fiscal.position-nl.csv    (6 positions, 15 account mappings)
//   data/account_account_tag.xml                   (48 account tags)
//   data/res_country_group.xml                     (mainland_nl)
// Regenerate with generate/bundle.ts against the pinned commit.
import rawBundle from './bundle.json';
import type {
  NlAccountBundleRow,
  NlAccountTagBundleRow,
  NlChartCounts,
  NlCountryGroupBundleRow,
  NlFiscalPositionBundleRow,
  NlProvenance,
  NlTaxBundleRow,
  NlTaxGroupBundleRow,
} from './types';

interface RawChartBundle {
  readonly provenance: NlProvenance;
  readonly counts: NlChartCounts;
  readonly accounts: readonly NlAccountBundleRow[];
  readonly accountTags: readonly NlAccountTagBundleRow[];
  readonly taxGroups: readonly NlTaxGroupBundleRow[];
  readonly fiscalPositions: readonly NlFiscalPositionBundleRow[];
  readonly taxes: readonly NlTaxBundleRow[];
  readonly countryGroup: NlCountryGroupBundleRow;
}

const bundle = rawBundle as unknown as RawChartBundle;

export const NL_PROVENANCE: NlProvenance = bundle.provenance;
export const NL_COUNTS: NlChartCounts = bundle.counts;
/** All 350 chart accounts, in CSV order. */
export const NL_ACCOUNTS: readonly NlAccountBundleRow[] = bundle.accounts;
/** All 48 account.account.tag records from the XML data file. */
export const NL_ACCOUNT_TAGS: readonly NlAccountTagBundleRow[] = bundle.accountTags;
export const NL_TAX_GROUPS: readonly NlTaxGroupBundleRow[] = bundle.taxGroups;
export const NL_FISCAL_POSITIONS: readonly NlFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const NL_TAXES: readonly NlTaxBundleRow[] = bundle.taxes;
/** The mainland_nl country group (base.nl minus the BES islands). */
export const NL_COUNTRY_GROUP: NlCountryGroupBundleRow = bundle.countryGroup;
