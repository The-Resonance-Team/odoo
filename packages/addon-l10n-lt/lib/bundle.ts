// Lithuania chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts from the l10n_lt template CSVs and the account tag XML.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Odoo translated text: en_US source plus the Lithuanian translation when shipped. */
export interface LtTranslatedText {
  readonly en_US?: string;
  readonly lt_LT?: string;
}

export interface LtAccountBundleRow {
  readonly xmlid: string;
  readonly name: LtTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** Odoo tag xmlids, verbatim (l10n_lt.* or account base data). */
  readonly tagXmlids: readonly string[];
}

export interface LtTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: LtTranslatedText;
  readonly countryCode: string;
}

export interface LtFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: LtTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Null when the position has no country (the EU positions use a country group). */
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface LtRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  /** Explicit CSV value; null means Odoo computes it (see docs/diff/l10n-lt.md). */
  readonly useInTaxClosing: boolean | null;
}

export interface LtTaxBundleRow {
  readonly xmlid: string;
  readonly name: LtTranslatedText;
  readonly description: LtTranslatedText | null;
  readonly invoiceLabel: LtTranslatedText | null;
  /** The l10n_lt_tax_code column: the code used in i.SAF and SAF-T. */
  readonly taxCode: string | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly sequence: number | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this one replaces (original_tax_ids; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly LtRepartitionBundleRow[];
}

export interface LtTagBundleRow {
  /** Bare XML record id, e.g. account_account_tag_b_4 (no module prefix). */
  readonly xmlid: string;
  readonly name: string;
  readonly applicability: string;
  readonly color: number | null;
}

export interface LtBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagRows: number;
  readonly tagNames: number;
  readonly taxesWithTaxCode: number;
  readonly fiscalPositionLinks: number;
  readonly alternativeLinks: number;
  readonly accountTagLinks: number;
}

interface LtRawBundle {
  readonly provenance: Record<string, unknown>;
  readonly counts: LtBundleCounts;
  readonly accounts: readonly LtAccountBundleRow[];
  readonly taxGroups: readonly LtTaxGroupBundleRow[];
  readonly taxes: readonly LtTaxBundleRow[];
  readonly fiscalPositions: readonly LtFiscalPositionBundleRow[];
  readonly tags: readonly LtTagBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as LtRawBundle;

export const LT_PROVENANCE = bundle.provenance;
export const LT_COUNTS = bundle.counts;
export const LT_ACCOUNTS: readonly LtAccountBundleRow[] = bundle.accounts;
export const LT_TAX_GROUPS: readonly LtTaxGroupBundleRow[] = bundle.taxGroups;
export const LT_TAXES: readonly LtTaxBundleRow[] = bundle.taxes;
export const LT_FISCAL_POSITIONS: readonly LtFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const LT_TAGS: readonly LtTagBundleRow[] = bundle.tags;
/** Distinct tax tag names on the repartition lines, in first-seen order. */
export const LT_TAG_NAMES: readonly string[] = bundle.tagNames;
