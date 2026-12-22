// Serbia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_rs/data/template/account.account-rs.csv (420 accounts)
//   addons/l10n_rs/data/template/account.tax.group-rs.csv (4 tax groups)
//   addons/l10n_rs/data/template/account.tax-rs.csv
//     (13 taxes, 52 repartition lines, 25 tag references, 12 distinct tag names)
//   addons/l10n_rs/data/template/account.fiscal.position-rs.csv
//     (2 fiscal positions, one account mapping on the foreign one)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only with
// generate/bundle.ts against the pinned commit and re-verify every count.
import rawBundle from './bundle.json';

/** Translated text: en_US source plus Odoo's sr@latin locale (BCP 47 sr-Latn). */
export interface RsTranslatedText {
  readonly en_US?: string;
  readonly sr_Latn?: string;
}

/**
 * One account.account template row. reconcile/nonTrade are null when the CSV
 * does not set them; Odoo's model default (False) applies then.
 */
export interface RsAccountBundleRow {
  readonly xmlid: string;
  readonly name: RsTranslatedText;
  /** Raw CSV code; chart loading right-pads it to code_digits (see normalizeRsAccountCode). */
  readonly code: string;
  readonly accountType: string;
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** Account parent; null for every RS row (the CSV has no parent_id column). */
  readonly parentXmlid: string | null;
}

export interface RsTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: RsTranslatedText;
  /** ISO code derived from the CSV country_id xmlid (base.rs -> RS). */
  readonly countryCode: string | null;
}

/** One repartition line: factorPercent is exact CSV decimal text. */
export interface RsRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/**
 * One account.tax template row. amount is exact CSV decimal text (null means
 * the Odoo default 0.0); active null means the CSV does not set it (default true).
 */
export interface RsTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: RsTranslatedText;
  readonly description: RsTranslatedText;
  readonly invoiceLabel: RsTranslatedText;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly active: boolean | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly RsRepartitionBundleRow[];
}

export interface RsFiscalPositionAccountMapping {
  readonly sourceAccountXmlid: string;
  readonly destinationAccountXmlid: string;
}

/**
 * One account.fiscal.position template row. autoApply null means the CSV does
 * not set it; countryCode null means no country (foreign customers).
 */
export interface RsFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: RsTranslatedText;
  readonly autoApply: boolean | null;
  readonly countryCode: string | null;
  readonly accountMappings: readonly RsFiscalPositionAccountMapping[];
}

export interface RsBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly distinctTagNames: number;
  readonly tagReferences: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountMappings: number;
  readonly fiscalPositionTaxLinks: number;
  readonly reportColumns: number;
  readonly reportLines: number;
  readonly reportExpressions: number;
  readonly reportTaxTags: number;
  readonly reportAggregation: number;
}

export interface RsProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface RsRawBundle {
  readonly provenance: RsProvenance;
  readonly counts: RsBundleCounts;
  readonly accounts: readonly RsAccountBundleRow[];
  readonly taxGroups: readonly RsTaxGroupBundleRow[];
  readonly taxes: readonly RsTaxBundleRow[];
  readonly fiscalPositions: readonly RsFiscalPositionBundleRow[];
}

const bundle = rawBundle as unknown as RsRawBundle;

export const RS_PROVENANCE: RsProvenance = bundle.provenance;
export const RS_COUNTS: RsBundleCounts = bundle.counts;
export const RS_ACCOUNTS: readonly RsAccountBundleRow[] = bundle.accounts;
export const RS_TAX_GROUPS: readonly RsTaxGroupBundleRow[] = bundle.taxGroups;
export const RS_TAXES: readonly RsTaxBundleRow[] = bundle.taxes;
export const RS_FISCAL_POSITIONS: readonly RsFiscalPositionBundleRow[] = bundle.fiscalPositions;

/** Distinct tax tag names the chart defines, in first-appearance order. */
export const RS_TAG_NAMES: readonly string[] = [
  ...new Set(RS_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
];
