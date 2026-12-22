// Tunisia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_tn/data/template/account.account-tn.csv (450 accounts: the
//     451-line CSV minus its header; no parent_id or active column)
//   addons/l10n_tn/data/template/account.tax.group-tn.csv (9 tax groups)
//   addons/l10n_tn/data/template/account.fiscal.position-tn.csv (3 positions)
//   addons/l10n_tn/data/template/account.tax-tn.csv (29 taxes; 4 repartition
//     lines each: base/tax x invoice/refund, the first inline on the tax row
//     and the other three on continuation rows)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
//
// Empty CSV cells keep Odoo's field default and are stored as null: an empty
// `active` is account.tax.active default True, an empty `factor_percent` is
// account.tax.repartition.line.factor_percent default 100. `@fr` columns are
// the fr_FR translations.
import rawBundle from './bundle.json';

export interface TnTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

export interface TnAccountBundleRow {
  readonly xmlid: string;
  /** Odoo code; the TN chart sets code_digits 6 but keeps 2-5 digit codes. */
  readonly code: string;
  readonly name: TnTranslatedText;
  readonly accountType: string;
  /** The CSV always sets it; account.account.reconcile default is False. */
  readonly reconcile: boolean;
  /** Account (not tax) tag xmlids, owned by the account module. */
  readonly tagXmlids: readonly string[];
}

export interface TnTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: TnTranslatedText;
  readonly countryCode: string;
}

export interface TnFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TnTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface TnRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; null means Odoo's default 100. */
  readonly factorPercent: string | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface TnTaxBundleRow {
  readonly xmlid: string;
  readonly name: TnTranslatedText;
  readonly description: TnTranslatedText | null;
  readonly invoiceLabel: TnTranslatedText | null;
  /** Exact CSV decimal text (19.0, 13.0, ..., 1). */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Null when unset: account.tax.active default is True. */
  readonly active: boolean | null;
  /** account.tax.original_tax_ids: the domestic taxes this tax replaces. */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly repartitionLines: readonly TnRepartitionBundleRow[];
}

export interface TnBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly fixedTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

export interface TnBundleProvenance {
  readonly odooCommit: string;
  readonly source: string;
  readonly documents: readonly string[];
}

interface TnRawBundle {
  readonly provenance: TnBundleProvenance;
  readonly counts: TnBundleCounts;
  readonly accounts: readonly TnAccountBundleRow[];
  readonly taxGroups: readonly TnTaxGroupBundleRow[];
  readonly fiscalPositions: readonly TnFiscalPositionBundleRow[];
  readonly taxes: readonly TnTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as TnRawBundle;

export const TN_PROVENANCE: TnBundleProvenance = bundle.provenance;
export const TN_COUNTS: TnBundleCounts = bundle.counts;
export const TN_ACCOUNTS: readonly TnAccountBundleRow[] = bundle.accounts;
export const TN_TAX_GROUPS: readonly TnTaxGroupBundleRow[] = bundle.taxGroups;
export const TN_FISCAL_POSITIONS: readonly TnFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const TN_TAXES: readonly TnTaxBundleRow[] = bundle.taxes;
export const TN_TAG_NAMES: readonly string[] = bundle.tagNames;
