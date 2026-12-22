// Tanzania chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_tz_account/data/template/account.account-tz.csv (164 accounts)
//   addons/l10n_tz_account/data/template/account.tax.group-tz.csv (2 tax groups)
//   addons/l10n_tz_account/data/template/account.tax-tz.csv (10 taxes,
//     40 repartition lines: 4 per tax, invoice/refund x base/tax)
//   addons/l10n_tz_account/data/template/account.fiscal.position-tz.csv
//     (4 fiscal positions)
// Distinct repartition tag names: 15. Data lives in bundle.json (generated
// deployment data, not linted source); this file is its typed surface.
// Regenerate only by re-running the one-off generator against the pinned
// commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface TzTranslatedText {
  readonly en_US?: string;
  readonly sw?: string;
}

export interface TzAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TzTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface TzTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: TzTranslatedText;
  readonly countryCode: string;
}

export interface TzRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV percent text; Odoo's field default is 100. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface TzTaxBundleRow {
  readonly xmlid: string;
  /** Exact CSV sequence; null when absent (Odoo default 1). */
  readonly sequence: number | null;
  readonly name: TzTranslatedText;
  readonly description: TzTranslatedText | null;
  readonly invoiceLabel: TzTranslatedText | null;
  /** Exact CSV decimal text; null means Odoo's amount default 0.0. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  /** The CSV has no include_base_amount column: Odoo default false. */
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly TzRepartitionBundleRow[];
}

export interface TzFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo default 10 when the CSV leaves sequence empty. */
  readonly sequence: number;
  readonly name: TzTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
}

export interface TzBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

export interface TzBundleProvenance {
  readonly module: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface TzRawBundle {
  readonly provenance: TzBundleProvenance;
  readonly counts: TzBundleCounts;
  readonly accounts: readonly TzAccountBundleRow[];
  readonly taxGroups: readonly TzTaxGroupBundleRow[];
  readonly taxes: readonly TzTaxBundleRow[];
  readonly fiscalPositions: readonly TzFiscalPositionBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as TzRawBundle;

export const TZ_PROVENANCE: TzBundleProvenance = bundle.provenance;
export const TZ_COUNTS: TzBundleCounts = bundle.counts;
export const TZ_ACCOUNTS: readonly TzAccountBundleRow[] = bundle.accounts;
export const TZ_TAX_GROUPS: readonly TzTaxGroupBundleRow[] = bundle.taxGroups;
export const TZ_TAXES: readonly TzTaxBundleRow[] = bundle.taxes;
export const TZ_FISCAL_POSITIONS: readonly TzFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const TZ_TAG_NAMES: readonly string[] = bundle.tagNames;
