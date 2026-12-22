// Lebanon chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts, from the l10n_lb_account sources listed in
// LB_PROVENANCE. Data lives in bundle.json (generated deployment data, not
// linted source); this file is its typed surface. Regenerate only by re-running
// the one-off generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface LbTranslatedText {
  /** Odoo's en_US source string; absent when the CSV cell is empty. */
  readonly en_US?: string;
  /** Odoo's ar_001 translation column (name@ar_001, description@ar_001, ...). */
  readonly ar_001?: string;
}

export interface LbAccountBundleRow {
  readonly xmlid: string;
  /** Parent account or group xmlid; null for a root group. */
  readonly parentXmlid: string | null;
  /** CSV active column: the 212 groups are inactive, the 373 accounts active. */
  readonly active: boolean | null;
  readonly name: LbTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface LbTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: LbTranslatedText;
  /** The country of base.lb, as a res.country code. */
  readonly countryCode: string;
}

export interface LbFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: LbTranslatedText;
  readonly sequence: number;
  readonly autoApply: boolean;
  /** account.fiscal.position model default; not a CSV column. */
  readonly vatRequired: boolean;
  /** account.fiscal.position model default; not a CSV column. */
  readonly active: boolean;
  /** base.lb for the Lebanon position; null for Non-Lebanon. */
  readonly countryCode: string | null;
}

export interface LbRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** account.account xmlid, or null when the line posts nowhere. */
  readonly accountXmlid: string | null;
}

export interface LbTaxBundleRow {
  readonly xmlid: string;
  readonly name: LbTranslatedText;
  readonly taxScope: string | null;
  readonly typeTaxUse: string;
  /** Exact CSV decimal text; null when the CSV cell is empty. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly description: LbTranslatedText | null;
  readonly invoiceLabel: LbTranslatedText | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this tax replaces when its fiscal position applies. */
  readonly originalTaxXmlids: readonly string[];
  /** account.tax model default: the CSV has no include_base_amount column. */
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly LbRepartitionBundleRow[];
}

export interface LbBundleCounts {
  readonly accountRows: number;
  readonly accountGroups: number;
  readonly accountLeaves: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

export interface LbBundleProvenance {
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

const bundle = rawBundle as unknown as {
  readonly provenance: LbBundleProvenance;
  readonly counts: LbBundleCounts;
  readonly accounts: readonly LbAccountBundleRow[];
  readonly taxGroups: readonly LbTaxGroupBundleRow[];
  readonly fiscalPositions: readonly LbFiscalPositionBundleRow[];
  readonly taxes: readonly LbTaxBundleRow[];
};

export const LB_PROVENANCE: LbBundleProvenance = bundle.provenance;
export const LB_COUNTS: LbBundleCounts = bundle.counts;
export const LB_ACCOUNTS: readonly LbAccountBundleRow[] = bundle.accounts;
export const LB_TAX_GROUPS: readonly LbTaxGroupBundleRow[] = bundle.taxGroups;
export const LB_FISCAL_POSITIONS: readonly LbFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const LB_TAXES: readonly LbTaxBundleRow[] = bundle.taxes;
