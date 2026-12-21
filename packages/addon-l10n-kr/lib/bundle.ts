// Korea chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts from the l10n_kr template CSVs and the tag CSV. Data lives
// in bundle.json (generated deployment data, not linted source); this file is
// its typed surface. Regenerate only by re-running the one-off generator
// against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface KrTranslatedText {
  readonly en_US?: string;
  readonly ko_KR?: string;
}

export interface KrAccountBundleRow {
  readonly xmlid: string;
  readonly name: KrTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly description: KrTranslatedText;
  readonly reconcile: boolean | null;
  readonly active: boolean;
  readonly nonTrade: boolean;
  /** Odoo tag xmlids, verbatim (account tags or module-qualified l10n_kr tags). */
  readonly tagXmlids: readonly string[];
  readonly parentXmlid: string | null;
  /** References an account.depreciation.model row carried in this bundle. */
  readonly depreciationModelXmlid: string | null;
}

export interface KrDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export interface KrFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: KrTranslatedText;
  readonly autoApply: boolean;
  /** Null for the Overseas position (no country). */
  readonly countryCode: string | null;
}

export interface KrTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: KrTranslatedText;
  readonly countryCode: string;
  readonly precedingSubtotal: KrTranslatedText | null;
}

export interface KrRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly accountXmlid: string | null;
  /** Explicit CSV value; null means Odoo computes it (see the tax docs). */
  readonly useInTaxClosing: boolean | null;
}

export interface KrTaxBundleRow {
  readonly xmlid: string;
  readonly name: KrTranslatedText;
  readonly description: KrTranslatedText | null;
  readonly invoiceLabel: KrTranslatedText | null;
  readonly taxGroupXmlid: string | null;
  readonly typeTaxUse: string;
  readonly amountType: string;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly active: boolean;
  /** Odoo price_include_override; null when the CSV leaves it empty. */
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this one replaces (original_tax_ids; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly childrenTaxXmlids: readonly string[];
  readonly repartitionLines: readonly KrRepartitionBundleRow[];
}

export interface KrTagBundleRow {
  /** Bare CSV id, e.g. l10n_kr_tag_sales_tax (the CSV has no module prefix). */
  readonly xmlid: string;
  readonly name: string;
  readonly applicability: string;
  readonly countryCode: string | null;
  readonly nameKo: string;
}

export interface KrBundleCounts {
  readonly accountRows: number;
  readonly depreciationModels: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagRows: number;
  readonly tagNames: number;
  readonly filiationLinks: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: KrBundleCounts;
  accounts: readonly KrAccountBundleRow[];
  depreciationModels: readonly KrDepreciationModelBundleRow[];
  fiscalPositions: readonly KrFiscalPositionBundleRow[];
  taxGroups: readonly KrTaxGroupBundleRow[];
  taxes: readonly KrTaxBundleRow[];
  tags: readonly KrTagBundleRow[];
  tagNames: readonly string[];
};

export const KR_PROVENANCE = bundle.provenance;
export const KR_COUNTS = bundle.counts;
export const KR_ACCOUNTS: readonly KrAccountBundleRow[] = bundle.accounts;
export const KR_DEPRECIATION_MODELS: readonly KrDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const KR_FISCAL_POSITIONS: readonly KrFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const KR_TAX_GROUPS: readonly KrTaxGroupBundleRow[] = bundle.taxGroups;
export const KR_TAXES: readonly KrTaxBundleRow[] = bundle.taxes;
export const KR_TAGS: readonly KrTagBundleRow[] = bundle.tags;
/** Distinct tag names on the tax repartition lines, in first-seen order. */
export const KR_TAG_NAMES: readonly string[] = bundle.tagNames;
