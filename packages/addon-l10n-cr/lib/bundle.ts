// Costa Rica chart/tax bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_cr/data/template/account.account-cr.csv (98 accounts, 9 types,
//     one account tax_ids link)
//   addons/l10n_cr/data/template/account.tax-cr.csv (2 percent taxes, 8
//     repartition lines: the inline first line plus 3 continuation rows each)
//   addons/l10n_cr/data/template/account.tax.group-cr.csv (1 group)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Odoo translated field text; `es` is the CSV's generic Spanish locale. */
export interface CrTranslatedText {
  readonly en_US?: string;
  readonly es?: string;
}

/** One account.account template row (account.account-cr.csv:2-99). */
export interface CrAccountBundleRow {
  readonly xmlid: string;
  readonly name: CrTranslatedText;
  /** Chart code exactly as in the CSV, e.g. '0.112001'. */
  readonly code: string;
  readonly accountType: string;
  /** CSV boolean; null when the column is empty (Odoo default applies). */
  readonly reconcile: boolean | null;
  /** account.tax template xmlids from the CSV tax_ids column. */
  readonly taxXmlids: readonly string[];
}

/** One account.tax.group template row (account.tax.group-cr.csv:2). */
export interface CrTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CrTranslatedText;
  /** ISO code derived from the CSV country_id xmlid (base.cr -> CR). */
  readonly countryCode: string;
}

/** One repartition line of a tax template row. */
export interface CrRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Repartition account xmlid; base lines leave it empty. */
  readonly accountXmlid: string | null;
}

/** One account.tax template row (account.tax-cr.csv:2-9). */
export interface CrTaxBundleRow {
  readonly xmlid: string;
  readonly name: CrTranslatedText;
  readonly description: CrTranslatedText | null;
  readonly invoiceLabel: CrTranslatedText | null;
  readonly sequence: number | null;
  /** Exact CSV decimal text; null leaves Odoo's 0.0 amount default. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CrRepartitionBundleRow[];
}

/** Row counts pinned by the generator's EXPECTED table. */
export interface CrBundleCounts {
  readonly accounts: number;
  readonly accountTypes: number;
  readonly accountTaxLinks: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly repartitionLines: number;
  readonly repartitionAccountLinks: number;
}

/** Where the bundle came from and what the package deliberately does not carry. */
export interface CrProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
  readonly outOfScope: readonly string[];
}

interface CrRawBundle {
  readonly provenance: CrProvenance;
  readonly counts: CrBundleCounts;
  readonly accounts: readonly CrAccountBundleRow[];
  readonly taxGroups: readonly CrTaxGroupBundleRow[];
  readonly taxes: readonly CrTaxBundleRow[];
}

const bundle = rawBundle as unknown as CrRawBundle;

export const CR_PROVENANCE: CrProvenance = bundle.provenance;
export const CR_COUNTS: CrBundleCounts = bundle.counts;
export const CR_ACCOUNTS: readonly CrAccountBundleRow[] = bundle.accounts;
export const CR_TAX_GROUPS: readonly CrTaxGroupBundleRow[] = bundle.taxGroups;
export const CR_TAXES: readonly CrTaxBundleRow[] = bundle.taxes;
