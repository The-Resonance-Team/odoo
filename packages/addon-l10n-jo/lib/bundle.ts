// Jordan chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_jo/data/template/account.account-jo_standard.csv (169 rows)
//   addons/l10n_jo/data/template/account.tax.group-jo_standard.csv (5 groups)
//   addons/l10n_jo/data/template/account.fiscal.position-jo_standard.csv
//     (2 positions)
//   addons/l10n_jo/data/template/account.tax-jo_standard.csv (29 taxes;
//     116 repartition lines, every tax row carrying its first line inline
//     plus three continuation rows)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the generator
// against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translated value from an Odoo CSV column pair `name` / `name@lang`. */
export interface JoTranslatedText {
  /** English source text (Odoo's msgid). */
  readonly en_US?: string;
  /** Arabic (World) translation from the `@ar_001` column. */
  readonly ar_001?: string;
}

/** One account.account-jo_standard.csv row. */
export interface JoAccountBundleRow {
  readonly xmlid: string;
  readonly name: JoTranslatedText;
  readonly code: string | null;
  readonly accountType: string;
  /** Null when the CSV leaves the cell empty: Odoo's False default applies. */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
}

/** One account.tax.group-jo_standard.csv row. */
export interface JoTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: JoTranslatedText;
  readonly countryCode: string;
}

/** One account.fiscal.position-jo_standard.csv row. */
export interface JoFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: JoTranslatedText;
  readonly sequence: number;
  readonly autoApply: boolean;
  /** Null for the position that does not restrict by country (Non-Jordan). */
  readonly countryCode: string | null;
}

/**
 * One repartition line of a tax. `factor_percent` and `use_in_tax_closing`
 * are not CSV columns here, so they are absent: Odoo's defaults (100 and the
 * computed value) apply.
 */
export interface JoRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One account.tax-jo_standard.csv record with its repartition lines. */
export interface JoTaxBundleRow {
  readonly xmlid: string;
  readonly name: JoTranslatedText;
  readonly description: JoTranslatedText | null;
  readonly invoiceLabel: JoTranslatedText | null;
  /** Exact CSV decimal text; null when the Odoo amount default 0.0 applies. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly active: boolean;
  readonly includeBaseAmount: boolean;
  readonly priceIncludeOverride: string | null;
  readonly repartitionLines: readonly JoRepartitionBundleRow[];
}

/** Counts asserted by the generator; also the bundle's fingerprint. */
export interface JoBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly divisionTaxes: number;
  readonly repartitionLines: number;
  readonly tagReferences: number;
  readonly distinctTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

/** Where the bundle came from: module, template, commit and source files. */
export interface JoProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
  readonly reportXml: string;
}

interface JoRawBundle {
  readonly provenance: JoProvenance;
  readonly counts: JoBundleCounts;
  readonly accounts: readonly JoAccountBundleRow[];
  readonly taxGroups: readonly JoTaxGroupBundleRow[];
  readonly fiscalPositions: readonly JoFiscalPositionBundleRow[];
  readonly taxes: readonly JoTaxBundleRow[];
}

const bundle = rawBundle as unknown as JoRawBundle;

export const JO_PROVENANCE: JoProvenance = bundle.provenance;
export const JO_COUNTS: JoBundleCounts = bundle.counts;
export const JO_ACCOUNTS: readonly JoAccountBundleRow[] = bundle.accounts;
export const JO_TAX_GROUPS: readonly JoTaxGroupBundleRow[] = bundle.taxGroups;
export const JO_FISCAL_POSITIONS: readonly JoFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const JO_TAXES: readonly JoTaxBundleRow[] = bundle.taxes;
