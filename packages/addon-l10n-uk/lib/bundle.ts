// United Kingdom chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_uk/data/template/account.tax-uk.csv
//     (17 percent taxes; 76 repartition lines counting the inline first line
//     on each tax row plus 59 continuation rows; 8 distinct tag names;
//     19 tax-alternative links; 18 tax-to-fiscal-position links)
//   addons/l10n_uk/data/template/account.tax.group-uk.csv (4 groups)
//   addons/l10n_uk/data/template/account.fiscal.position-uk.csv (3 positions)
//   addons/l10n_uk/data/template/account.account-uk.csv (119 accounts; the
//     loader creates only the tax-reference closure)
//   addons/l10n_uk/data/country_group.xml (1 group: UKXI)
//   addons/l10n_uk/data/account_tax_report_data.xml is counted only
//     (1 report, 12 lines, 9 expressions, 8 tax_tags): its account.report
//     rows are not loaded.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface UkTranslatedText {
  readonly en_US?: string;
}

export interface UkAccountBundleRow {
  readonly xmlid: string;
  readonly name: UkTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  /** References an account.depreciation.model the closure loader does not create. */
  readonly depreciationModelXmlid: string | null;
}

export interface UkTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: UkTranslatedText;
  readonly countryCode: string;
  /** `preceding_subtotal` (translated char); null when absent. */
  readonly precedingSubtotal: UkTranslatedText | null;
}

export interface UkFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: UkTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  /** `country_group_id` xmlid (l10n_uk.country_group_ukxi or account.europe_vat). */
  readonly countryGroupXmlid: string | null;
}

export interface UkCountryGroupBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: UkTranslatedText;
  readonly countryCodes: readonly string[];
}

export interface UkRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  /** Explicit CSV value; null means Odoo computes it (see repartition.ts). */
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface UkTaxBundleRow {
  readonly xmlid: string;
  readonly name: UkTranslatedText;
  readonly description: UkTranslatedText | null;
  readonly invoiceLabel: UkTranslatedText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  /** `tax_scope`; null when absent. */
  readonly taxScope: string | null;
  /** `sequence`; Odoo default 1. */
  readonly sequence: number;
  /** `active`; three NI taxes and one fiscal position are inactive until the NI hook. */
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  /** Taxes this one replaces (`original_tax_ids`; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly UkRepartitionBundleRow[];
}

export interface UkBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly countryGroups: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly filiationLinks: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
  readonly reportLines: number;
  readonly reportExpressions: number;
  readonly reportTaxTagsExpressions: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: UkBundleCounts;
  accounts: readonly UkAccountBundleRow[];
  taxGroups: readonly UkTaxGroupBundleRow[];
  fiscalPositions: readonly UkFiscalPositionBundleRow[];
  countryGroups: readonly UkCountryGroupBundleRow[];
  taxes: readonly UkTaxBundleRow[];
  tagNames: readonly string[];
};

export const UK_PROVENANCE = bundle.provenance;
export const UK_COUNTS = bundle.counts;
export const UK_ACCOUNTS: readonly UkAccountBundleRow[] = bundle.accounts;
export const UK_TAX_GROUPS: readonly UkTaxGroupBundleRow[] = bundle.taxGroups;
export const UK_FISCAL_POSITIONS: readonly UkFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const UK_COUNTRY_GROUPS: readonly UkCountryGroupBundleRow[] = bundle.countryGroups;
export const UK_TAXES: readonly UkTaxBundleRow[] = bundle.taxes;
export const UK_TAG_NAMES: readonly string[] = bundle.tagNames;
