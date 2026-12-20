// Bolivia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_bo/data/template/account.account-bo.csv (127 accounts;
//     every code is at most 6 characters, matching code_digits '6')
//   addons/l10n_bo/data/template/account.tax.group-bo.csv (9 groups, country BO)
//   addons/l10n_bo/data/template/account.tax-bo.csv (27 taxes: 17 percent
//     leaves, 7 division leaves and 3 group taxes; 96 repartition lines
//     counting the inline first line on each leaf tax row plus continuation
//     rows; 19 distinct repartition tag names; 10 children links)
//   addons/l10n_bo/data/template/account.fiscal.position-bo.csv (3 positions,
//     two domestic and one international without a country)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface BoTranslatedText {
  readonly en_US?: string;
  /** Source column suffix `@es` (Odoo language `es`). */
  readonly es?: string;
  /** Source column suffix `@es_419` used by the tax report XML. */
  readonly es_419?: string;
}

export interface BoAccountBundleRow {
  readonly xmlid: string;
  readonly name: BoTranslatedText;
  readonly code: string;
  readonly accountType: string;
  /** `tag_ids`: account.account tag xmlids (operating/investing/financing). */
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** No parent_id column in the BO template, so always null today. */
  readonly parentXmlid: string | null;
}

export interface BoTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: BoTranslatedText;
  readonly countryCode: string;
}

export interface BoFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BoTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Null for the International position (no country). */
  readonly countryCode: string | null;
}

export interface BoRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Odoo default '100' when the CSV has no value (account_tax.py:5220-5226). */
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface BoTaxBundleRow {
  readonly xmlid: string;
  readonly name: BoTranslatedText;
  readonly description: BoTranslatedText | null;
  readonly invoiceLabel: string | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** `is_base_affected`: null when the CSV omits it (Odoo default True). */
  readonly isBaseAffected: boolean | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  /** `price_include_override`: 'tax_included', 'tax_excluded' or null. */
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly BoRepartitionBundleRow[];
}

export interface BoBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly divisionTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly taxAccountRefs: number;
  readonly uniqueTaxAccounts: number;
  readonly tagNames: number;
  readonly childrenLinks: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly priceIncludedTaxes: number;
  readonly priceExcludedTaxes: number;
  readonly isBaseAffectedExplicit: number;
  readonly includeBaseAmountTaxes: number;
}

export interface BoProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface BoRawBundle {
  readonly provenance: BoProvenance;
  readonly counts: BoBundleCounts;
  readonly accounts: readonly BoAccountBundleRow[];
  readonly taxGroups: readonly BoTaxGroupBundleRow[];
  readonly fiscalPositions: readonly BoFiscalPositionBundleRow[];
  readonly taxes: readonly BoTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as BoRawBundle;

export const BO_PROVENANCE: BoProvenance = bundle.provenance;
export const BO_COUNTS: BoBundleCounts = bundle.counts;
export const BO_ACCOUNTS: readonly BoAccountBundleRow[] = bundle.accounts;
export const BO_TAX_GROUPS: readonly BoTaxGroupBundleRow[] = bundle.taxGroups;
export const BO_FISCAL_POSITIONS: readonly BoFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const BO_TAXES: readonly BoTaxBundleRow[] = bundle.taxes;
export const BO_TAG_NAMES: readonly string[] = bundle.tagNames;
