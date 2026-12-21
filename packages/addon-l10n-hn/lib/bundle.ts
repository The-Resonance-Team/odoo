// Honduras chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_hn/data/template/account.account-hn.csv (34 accounts; every
//     code is 9 characters, matching the template's code_digits '9')
//   addons/l10n_hn/data/template/account.tax.group-hn.csv (1 group, country HN)
//   addons/l10n_hn/data/template/account.tax-hn.csv (2 percent taxes: ISV
//     receivable on purchases and ISV payable on sales, the latter price
//     included; 8 repartition lines counting the inline first line on each tax
//     row plus continuation rows; no tags, no children, no originals)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface HnTranslatedText {
  readonly en_US?: string;
  /** Source column suffix `@es` (Odoo language `es`). */
  readonly es?: string;
}

export interface HnAccountBundleRow {
  readonly xmlid: string;
  readonly name: HnTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  /** No parent_id column in the HN template, so always null today. */
  readonly parentXmlid: string | null;
}

export interface HnTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: HnTranslatedText;
  readonly countryCode: string;
}

export interface HnRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Odoo default '100' when the CSV has no value (account_tax.py:5220-5226). */
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface HnTaxBundleRow {
  readonly xmlid: string;
  readonly name: HnTranslatedText;
  readonly description: HnTranslatedText | null;
  readonly invoiceLabel: HnTranslatedText | null;
  /** Exact CSV decimal text; null when absent (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** `price_include_override`: 'tax_included', 'tax_excluded' or null. */
  readonly priceIncludeOverride: string | null;
  readonly includeBaseAmount: boolean;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly HnRepartitionBundleRow[];
}

export interface HnBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly repartitionLines: number;
  readonly taxAccountRefs: number;
  readonly uniqueTaxAccounts: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly priceIncludedTaxes: number;
}

export interface HnProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface HnRawBundle {
  readonly provenance: HnProvenance;
  readonly counts: HnBundleCounts;
  readonly accounts: readonly HnAccountBundleRow[];
  readonly taxGroups: readonly HnTaxGroupBundleRow[];
  readonly taxes: readonly HnTaxBundleRow[];
}

const bundle = rawBundle as unknown as HnRawBundle;

export const HN_PROVENANCE: HnProvenance = bundle.provenance;
export const HN_BUNDLE_COUNTS: HnBundleCounts = bundle.counts;
export const HN_ACCOUNTS: readonly HnAccountBundleRow[] = bundle.accounts;
export const HN_TAX_GROUPS: readonly HnTaxGroupBundleRow[] = bundle.taxGroups;
export const HN_TAXES: readonly HnTaxBundleRow[] = bundle.taxes;
