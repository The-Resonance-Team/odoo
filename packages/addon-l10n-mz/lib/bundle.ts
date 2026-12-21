// Mozambique chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_mz/data/template/account.account-mz.csv (411 rows: 311 active
//     leaf accounts and 100 inactive parent/group accounts)
//   addons/l10n_mz/data/template/account.tax-mz.csv (11 percent taxes,
//     44 repartition lines: 4 per tax, inline first line plus 3 continuation
//     rows; 8 distinct tag names, all numeric)
//   addons/l10n_mz/data/template/account.tax.group-mz.csv (3 tax groups)
//   addons/l10n_mz/data/template/account.fiscal.position-mz.csv (2 positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translatable Odoo Char: only the en_US msgid of the CSV is recorded. */
export interface MzTranslatedText {
  readonly en_US?: string;
}

export interface MzAccountBundleRow {
  readonly xmlid: string;
  readonly name: MzTranslatedText;
  /** Raw CSV code; Odoo pads active codes to 7 digits (mzAccountCode). */
  readonly code: string;
  readonly accountType: string;
  /** CSV active column: false for the parent/group rows of the plan. */
  readonly active: boolean | null;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly parentXmlid: string | null;
}

export interface MzTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: MzTranslatedText;
  readonly countryCode: string;
}

export interface MzFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MzTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
}

export interface MzRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface MzTaxBundleRow {
  readonly xmlid: string;
  readonly name: MzTranslatedText;
  readonly description: MzTranslatedText | null;
  /** Exact CSV decimal text. */
  readonly amount: string | null;
  /** Odoo's 'percent' default when the CSV has no amount_type column. */
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  /** account.tax original_tax_ids (tax mapping on the fiscal positions). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly MzRepartitionBundleRow[];
}

export interface MzBundleCounts {
  readonly accountRows: number;
  readonly inactiveAccounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly distinctTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface MzRawBundle {
  readonly provenance: Record<string, unknown>;
  readonly counts: MzBundleCounts;
  readonly accounts: readonly MzAccountBundleRow[];
  readonly taxGroups: readonly MzTaxGroupBundleRow[];
  readonly fiscalPositions: readonly MzFiscalPositionBundleRow[];
  readonly taxes: readonly MzTaxBundleRow[];
}

const bundle = rawBundle as unknown as MzRawBundle;

export const MZ_PROVENANCE: Record<string, unknown> = bundle.provenance;
export const MZ_COUNTS: MzBundleCounts = bundle.counts;
export const MZ_ACCOUNTS: readonly MzAccountBundleRow[] = bundle.accounts;
export const MZ_TAX_GROUPS: readonly MzTaxGroupBundleRow[] = bundle.taxGroups;
export const MZ_FISCAL_POSITIONS: readonly MzFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const MZ_TAXES: readonly MzTaxBundleRow[] = bundle.taxes;
