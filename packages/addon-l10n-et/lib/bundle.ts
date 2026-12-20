// Ethiopia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_et/data/template/account.account-et.csv (100 accounts)
//   addons/l10n_et/data/template/account.tax.group-et.csv (5 tax groups)
//   addons/l10n_et/data/template/account.tax-et.csv
//     (13 taxes, 52 repartition lines: 4 per tax, the inline first line on
//     each tax row plus 3 continuation rows)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
//
// Odoo applies defaults the CSV leaves empty: reconcile False, amount_type
// 'percent', factor_percent 100 and price_include_override 'tax_excluded'.
// The bundle records the applied reconcile value and keeps the other empty
// columns as null, so a consumer never re-implements those defaults.
import rawBundle from './bundle.json';

/** One `account.account` row of the ET chart. */
export interface EtAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: string;
  readonly accountType: string;
  /** Applied Odoo value: the CSV's empty cell is the Boolean default False. */
  readonly reconcile: boolean;
}

/** One `account.tax.group` row of the ET chart. */
export interface EtTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: string;
  /** The CSV country_id ref base.et, as an ISO code. */
  readonly countryCode: string;
}

/** One repartition line of an `account.tax` row. */
export interface EtRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One `account.tax` row of the ET chart. */
export interface EtTaxBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly description: string | null;
  readonly invoiceLabel: string | null;
  /** Exact CSV decimal text; Odoo's default 0.0 when the column is empty. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Odoo default 'tax_excluded' when the CSV column is empty (null here). */
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly EtRepartitionBundleRow[];
}

/** The source data census of the ET chart, pinned by the tests. */
export interface EtBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
}

interface EtRawBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly accounts: readonly EtAccountBundleRow[];
  readonly taxGroups: readonly EtTaxGroupBundleRow[];
  readonly taxes: readonly EtTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as EtRawBundle;

/** Source addon files and pinned commit the data came from. */
export const ET_PROVENANCE = bundle.provenance;

/** The 100 `account.account` rows in CSV order. */
export const ET_ACCOUNTS: readonly EtAccountBundleRow[] = bundle.accounts;

/** The 5 `account.tax.group` rows in CSV order. */
export const ET_TAX_GROUPS: readonly EtTaxGroupBundleRow[] = bundle.taxGroups;

/** The 13 `account.tax` rows in CSV order, each with its 4 repartition lines. */
export const ET_TAXES: readonly EtTaxBundleRow[] = bundle.taxes;

/** Every distinct repartition tag name used by the ET taxes. */
export const ET_TAG_NAMES: readonly string[] = bundle.tagNames;

/** The country of the ET chart template (base.et). */
export const ET_COUNTRY_CODE = 'ET';

/** The source data census of the ET chart. */
export function etBundleCounts(): EtBundleCounts {
  return {
    accounts: ET_ACCOUNTS.length,
    taxGroups: ET_TAX_GROUPS.length,
    taxes: ET_TAXES.length,
    repartitionLines: ET_TAXES.reduce((total, tax) => total + tax.repartitionLines.length, 0),
    tagNames: ET_TAG_NAMES.length,
  };
}
