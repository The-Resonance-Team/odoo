// Georgia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_ge/data/template/account.account-ge.csv (306 accounts)
//   addons/l10n_ge/data/template/account.tax.group-ge.csv (5 tax groups)
//   addons/l10n_ge/data/template/account.fiscal.position-ge.csv (4 positions)
//   addons/l10n_ge/data/template/account.tax-ge.csv
//     (36 taxes, 150 repartition lines: one inline first line per tax row plus
//     114 continuation rows; 53 distinct tag names; 25 fiscal-position links
//     and 10 original-tax links)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate with generate/bundle.ts against
// the pinned commit and re-verify every count.
//
// Odoo applies defaults the CSV leaves empty: reconcile/non_trade false, active
// true. The bundle records those applied values; a null field still means the
// CSV did not set it where Odoo has no simple default (use_in_tax_closing).
import rawBundle from './bundle.json';

/** One translatable text: en_US msgid plus the Georgian (ka) translation when present. */
export interface GeTranslatedText {
  readonly en_US?: string;
  readonly ka?: string;
}

/** One `account.account` row of the GE chart. */
export interface GeAccountBundleRow {
  readonly xmlid: string;
  readonly name: GeTranslatedText;
  readonly code: string;
  readonly accountType: string;
  /** Applied Odoo value: the CSV's empty cell is the Boolean default False. */
  readonly reconcile: boolean;
  /** Applied Odoo value: the CSV's empty cell is the Boolean default False. */
  readonly nonTrade: boolean;
  /** Applied Odoo value: the CSV's empty cell is the Boolean default True. */
  readonly active: boolean;
  readonly parentXmlid: string | null;
}

/** One `account.tax.group` row of the GE chart. */
export interface GeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: GeTranslatedText;
  /** The CSV country_id ref base.ge, as an ISO code. */
  readonly countryCode: string;
}

/** One `account.fiscal.position` row of the GE chart. */
export interface GeFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: GeTranslatedText;
  readonly autoApply: boolean;
  readonly sequence: number;
  /** Null when the position applies to every country (the foreign position). */
  readonly countryCode: string | null;
  readonly vatRequired: boolean;
}

/** One repartition line of an `account.tax` row. */
export interface GeRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Odoo Float default 100 when the CSV column is empty. */
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One `account.tax` row of the GE chart. */
export interface GeTaxBundleRow {
  readonly xmlid: string;
  readonly name: GeTranslatedText;
  readonly description: GeTranslatedText | null;
  readonly invoiceLabel: GeTranslatedText | null;
  /** Exact CSV decimal text; null means Odoo's Float default 0.0 applies. */
  readonly amount: string | null;
  /** Odoo default 'percent' when the CSV column is empty. */
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly taxExigibility: string | null;
  readonly repartitionLines: readonly GeRepartitionBundleRow[];
}

/** The source data census of the GE chart, pinned by the tests. */
export interface GeBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface GeRawBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly accounts: readonly GeAccountBundleRow[];
  readonly taxGroups: readonly GeTaxGroupBundleRow[];
  readonly fiscalPositions: readonly GeFiscalPositionBundleRow[];
  readonly taxes: readonly GeTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as GeRawBundle;

/** Source addon files and pinned commit the data came from. */
export const GE_PROVENANCE = bundle.provenance;

/** The 306 `account.account` rows in CSV order. */
export const GE_ACCOUNTS: readonly GeAccountBundleRow[] = bundle.accounts;

/** The 5 `account.tax.group` rows in CSV order. */
export const GE_TAX_GROUPS: readonly GeTaxGroupBundleRow[] = bundle.taxGroups;

/** The 4 `account.fiscal.position` rows in CSV order. */
export const GE_FISCAL_POSITIONS: readonly GeFiscalPositionBundleRow[] = bundle.fiscalPositions;

/** The 36 `account.tax` rows in CSV order, each with its repartition lines. */
export const GE_TAXES: readonly GeTaxBundleRow[] = bundle.taxes;

/** Every distinct repartition tag name used by the GE taxes, sorted. */
export const GE_TAG_NAMES: readonly string[] = bundle.tagNames;

/** The country of the GE chart template (base.ge). */
export const GE_COUNTRY_CODE = 'GE';

/** The xmlid of the GE fiscal country, as the chart template references it. */
export const GE_FISCAL_COUNTRY_XMLID = 'base.ge';

/** The source data census of the GE chart, computed from the rows themselves. */
export function geBundleCounts(): GeBundleCounts {
  return {
    accounts: GE_ACCOUNTS.length,
    taxGroups: GE_TAX_GROUPS.length,
    fiscalPositions: GE_FISCAL_POSITIONS.length,
    taxes: GE_TAXES.length,
    repartitionLines: GE_TAXES.reduce((total, tax) => total + tax.repartitionLines.length, 0),
    tagNames: GE_TAG_NAMES.length,
    fiscalPositionLinks: GE_TAXES.reduce(
      (total, tax) => total + tax.fiscalPositionXmlids.length,
      0,
    ),
    originalTaxLinks: GE_TAXES.reduce((total, tax) => total + tax.originalTaxXmlids.length, 0),
  };
}
