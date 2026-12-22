// Uganda chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_ug/data/template/account.account-ug.csv (124 accounts, no
//     active/parent/depreciation/tag columns)
//   addons/l10n_ug/data/template/account.tax.group-ug.csv (1 group)
//   addons/l10n_ug/data/template/account.fiscal.position-ug.csv (2 positions)
//   addons/l10n_ug/data/template/account.tax-ug.csv (18 taxes: 9 sale + 9
//     purchase; 80 repartition lines counting the inline first line on each
//     tax row plus 62 continuation rows; 32 distinct tag names)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface UgTranslatedText {
  readonly en_US?: string;
}

export interface UgAccountBundleRow {
  readonly xmlid: string;
  readonly name: UgTranslatedText;
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** Null: the CSV has no active column, so Odoo's True default applies. */
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  readonly depreciationModelXmlid: string | null;
  readonly tagXmlids: readonly string[];
}

export interface UgTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: UgTranslatedText;
  readonly countryCode: string;
}

export interface UgFiscalPositionBundleRow {
  readonly xmlid: string;
  /** The CSV has no sequence column; Integer stores unset as 0. */
  readonly sequence: number;
  readonly name: UgTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface UgRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; account.tax.repartition.line default 100. */
  readonly factorPercent: string;
  /** Null: no use_in_tax_closing column, Odoo computes it from the account type. */
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface UgTaxBundleRow {
  readonly xmlid: string;
  readonly name: UgTranslatedText;
  readonly description: UgTranslatedText | null;
  readonly invoiceLabel: UgTranslatedText | null;
  /** Exact CSV decimal text; the ORM converts it to float. */
  readonly amount: string | null;
  /** Odoo default 'percent' when the CSV has no amount_type column. */
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  /** Odoo default True when the CSV has no active column. */
  readonly active: boolean;
  /** account.tax.sequence default 10 (account_tax.py:31). */
  readonly sequence: number;
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly UgRepartitionBundleRow[];
}

export interface UgBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly saleTaxes: number;
  readonly purchaseTaxes: number;
  readonly activeTaxes: number;
  readonly inactiveTaxes: number;
  readonly repartitionLines: number;
  readonly tagReferences: number;
  readonly distinctTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly reportColumns: number;
  readonly reportLines: number;
  readonly reportExpressions: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: UgBundleCounts;
  accounts: readonly UgAccountBundleRow[];
  taxGroups: readonly UgTaxGroupBundleRow[];
  fiscalPositions: readonly UgFiscalPositionBundleRow[];
  taxes: readonly UgTaxBundleRow[];
};

export const UG_PROVENANCE = bundle.provenance;
export const UG_COUNTS = bundle.counts;
export const UG_ACCOUNTS: readonly UgAccountBundleRow[] = bundle.accounts;
export const UG_TAX_GROUPS: readonly UgTaxGroupBundleRow[] = bundle.taxGroups;
export const UG_FISCAL_POSITIONS: readonly UgFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const UG_TAXES: readonly UgTaxBundleRow[] = bundle.taxes;

/** Distinct repartition tag names, in first-reference order. */
export const UG_TAX_TAG_NAMES: readonly string[] = [
  ...new Set(UG_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
];
