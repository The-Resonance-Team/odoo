// Rwanda chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_rw/data/template/account.account-rw.csv (164 accounts)
//   addons/l10n_rw/data/template/account.tax.group-rw.csv (2 tax groups)
//   addons/l10n_rw/data/template/account.fiscal.position-rw.csv
//     (2 fiscal positions)
//   addons/l10n_rw/data/template/account.tax-rw.csv
//     (9 taxes: all percent leaves; 36 repartition lines: 4 per tax)
// Distinct repartition tag names: 9. Data lives in bundle.json (generated
// deployment data, not linted source); this file is its typed surface.
// Regenerate with generate/bundle.ts against the pinned commit.
import rawBundle from './bundle.json';

/** Odoo translated Char/Text value; only the en_US source is captured. */
export interface RwTranslatedText {
  readonly en_US?: string;
}

export interface RwProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

export interface RwBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagOccurrences: number;
  readonly distinctTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

export interface RwAccountBundleRow {
  readonly xmlid: string;
  readonly name: RwTranslatedText;
  readonly code: string;
  readonly accountType: string;
  /** null when the CSV leaves the cell empty (Odoo field default applies). */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface RwTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: RwTranslatedText;
  readonly countryCode: string | null;
}

export interface RwFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: RwTranslatedText;
  readonly sequence: number;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface RwRepartitionBundleRow {
  readonly factorPercent: string;
  readonly repartitionType: string;
  readonly documentType: string;
  /** Tax tag names as written in the CSV ('||'-separated there). */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface RwTaxBundleRow {
  readonly xmlid: string;
  /** CSV sequence (1..9 in l10n_rw); Odoo's Integer default is 0 when absent. */
  readonly sequence: number;
  readonly name: RwTranslatedText;
  readonly description: RwTranslatedText | null;
  readonly invoiceLabel: RwTranslatedText | null;
  /** Exact CSV decimal text; null when the cell is empty. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly RwRepartitionBundleRow[];
}

interface RwRawBundle {
  readonly provenance: RwProvenance;
  readonly counts: RwBundleCounts;
  readonly accounts: readonly RwAccountBundleRow[];
  readonly taxGroups: readonly RwTaxGroupBundleRow[];
  readonly fiscalPositions: readonly RwFiscalPositionBundleRow[];
  readonly taxes: readonly RwTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as RwRawBundle;

export const RW_PROVENANCE: RwProvenance = bundle.provenance;
export const RW_BUNDLE_COUNTS: RwBundleCounts = bundle.counts;
export const RW_ACCOUNTS: readonly RwAccountBundleRow[] = bundle.accounts;
export const RW_TAX_GROUPS: readonly RwTaxGroupBundleRow[] = bundle.taxGroups;
export const RW_FISCAL_POSITIONS: readonly RwFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const RW_TAXES: readonly RwTaxBundleRow[] = bundle.taxes;
export const RW_TAG_NAMES: readonly string[] = bundle.tagNames;
