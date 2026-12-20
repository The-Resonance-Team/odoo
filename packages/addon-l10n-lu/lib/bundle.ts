// Luxembourg (l10n_lu) chart bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_lu/data/template/account.account-lu.csv (746 accounts)
//   addons/l10n_lu/data/template/account.tax-lu.csv (199 percent taxes and
//     1006 repartition lines: the inline first line of each tax row plus 807
//     blank-id continuation rows)
//   addons/l10n_lu/data/template/account.tax.group-lu.csv (12 groups)
//   addons/l10n_lu/data/template/account.fiscal.position-lu.csv (5 positions)
//   addons/l10n_lu/data/account.account.tag.csv (60 account tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Translated char values keyed by Odoo language code (`fr` is generic, chart_template.py:1522-1534). */
export interface LuTranslatedText {
  readonly en_US?: string;
  readonly fr?: string;
  readonly de?: string;
  readonly lb?: string;
}

export interface LuAccountBundleRow {
  readonly xmlid: string;
  readonly name: LuTranslatedText;
  /** Raw CSV code; Odoo pads it to code_digits (6) when loading. */
  readonly code: string;
  readonly accountType: string;
  /** Odoo Boolean; null when the CSV leaves the column empty. */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** account.account.tag xmlids (`l10n_lu.<id>`). */
  readonly tagXmlids: readonly string[];
}

export interface LuAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly applicability: string;
  readonly countryCode: string | null;
}

export interface LuTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: LuTranslatedText;
  readonly countryCode: string | null;
}

export interface LuFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: LuTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface LuRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Odoo factor_percent default 100 when the CSV is empty. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface LuTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly description: LuTranslatedText | null;
  readonly invoiceLabel: LuTranslatedText | null;
  readonly name: LuTranslatedText;
  /** Exact CSV decimal text; null for a missing column (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly ublCiiTaxCategoryCode: string | null;
  readonly ublCiiTaxExemptionReasonCode: string | null;
  readonly repartitionLines: readonly LuRepartitionBundleRow[];
}

export interface LuBundleCounts {
  readonly accountRows: number;
  readonly accountTags: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly taxTagLinks: number;
  readonly distinctTaxTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly accountTagLinks: number;
}

export interface LuProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface RawBundle {
  readonly provenance: LuProvenance;
  readonly counts: LuBundleCounts;
  readonly accounts: readonly LuAccountBundleRow[];
  readonly accountTags: readonly LuAccountTagBundleRow[];
  readonly taxGroups: readonly LuTaxGroupBundleRow[];
  readonly fiscalPositions: readonly LuFiscalPositionBundleRow[];
  readonly taxes: readonly LuTaxBundleRow[];
}

const bundle = rawBundle as unknown as RawBundle;

export const LU_PROVENANCE: LuProvenance = bundle.provenance;
export const LU_COUNTS: LuBundleCounts = bundle.counts;
export const LU_ACCOUNTS: readonly LuAccountBundleRow[] = bundle.accounts;
export const LU_ACCOUNT_TAGS: readonly LuAccountTagBundleRow[] = bundle.accountTags;
export const LU_TAX_GROUPS: readonly LuTaxGroupBundleRow[] = bundle.taxGroups;
export const LU_FISCAL_POSITIONS: readonly LuFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const LU_TAXES: readonly LuTaxBundleRow[] = bundle.taxes;

/** Distinct tag names referenced by tax repartition lines, sorted. */
export const LU_TAX_TAG_NAMES: readonly string[] = [
  ...new Set(LU_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
].sort();
