// Norway chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20 @67611077d3ee) sources:
//   addons/l10n_no/data/template/account.account-no.csv (746 accounts)
//   addons/l10n_no/data/template/account.tax.group-no.csv (5 tax groups)
//   addons/l10n_no/data/template/account.tax-no.csv
//     (32 taxes, 148 repartition lines: one inline row per tax plus the CSV
//     continuation rows; 39 distinct tax tag names)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate with generate/bundle.ts against
// the pinned commit and re-verify every count.
import rawBundle from './bundle.json';

/** A translated char field: the English source plus the Norwegian Bokmål value when present. */
export interface NorwayTranslatedText {
  readonly en_US?: string;
  readonly nb_NO?: string;
}

/** One account.account template row (account.account-no.csv). */
export interface NorwayAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: NorwayTranslatedText;
  /** Odoo account_type selection value. */
  readonly accountType: string;
  /** account.account.tag names from tag_ids (financing/operating only in this chart). */
  readonly tagNames: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

/** One account.tax.group template row (account.tax.group-no.csv). */
export interface NorwayTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: NorwayTranslatedText;
  /** ISO code of the group's country_id (base.no -> NO). */
  readonly countryCode: string;
}

/** One tax repartition line of a tax template row. */
export interface NorwayRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
  /** Exact CSV decimal text; null means Odoo's 100 default. */
  readonly factorPercent: string | null;
  readonly tagNames: readonly string[];
}

/** One account.tax template row (account.tax-no.csv). */
export interface NorwayTaxBundleRow {
  readonly xmlid: string;
  readonly name: NorwayTranslatedText;
  readonly description: NorwayTranslatedText | null;
  readonly invoiceLabel: NorwayTranslatedText | null;
  /** Exact CSV decimal text; null means Odoo's 0.0 default. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** l10n_no_standard_code: the Norwegian standard tax code. */
  readonly standardCode: string | null;
  /** Odoo's active default is true; the CSV marks the deprecated taxes false. */
  readonly active: boolean;
  readonly repartitionLines: readonly NorwayRepartitionBundleRow[];
}

interface NorwayRawBundle {
  readonly accounts: readonly NorwayAccountBundleRow[];
  readonly taxGroups: readonly NorwayTaxGroupBundleRow[];
  readonly taxes: readonly NorwayTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as NorwayRawBundle;

export const NORWAY_ACCOUNTS: readonly NorwayAccountBundleRow[] = bundle.accounts;
export const NORWAY_TAX_GROUPS: readonly NorwayTaxGroupBundleRow[] = bundle.taxGroups;
export const NORWAY_TAXES: readonly NorwayTaxBundleRow[] = bundle.taxes;
/** Distinct tag names used by the tax repartition lines, sorted. */
export const NORWAY_TAG_NAMES: readonly string[] = bundle.tagNames;
