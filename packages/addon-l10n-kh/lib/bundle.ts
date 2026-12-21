// Cambodia chart/tax deployment bundle (generated once; never reads odoo-old
// at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_kh/data/template/account.account-kh.csv
//     (191 rows: 85 inactive group rows + 106 active accounts, 103 of them
//     parented)
//   addons/l10n_kh/data/template/account.fiscal.position-kh.csv (3 positions)
//   addons/l10n_kh/data/template/account.tax.group-kh.csv (13 groups)
//   addons/l10n_kh/data/template/account.tax-kh.csv
//     (47 taxes, all percent leaves; 196 repartition lines counting the
//     inline first line on each tax row plus continuation rows; 48 distinct
//     repartition tag names; 12 original-tax links; 47 tax-to-fiscal-position
//     links)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate by re-running the generator
// against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/**
 * A template text value. `en_US` is the CSV base text; the other keys are the
 * literal CSV column suffix, so account and fiscal-position names use
 * `km_KH` while tax descriptions use the CSV's own `kh` suffix.
 */
export interface KhTranslatedText {
  readonly en_US?: string;
  readonly km_KH?: string;
  readonly kh?: string;
}

export interface KhAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  /** Null when the CSV cell is empty (Odoo default true applies). */
  readonly active: boolean | null;
  readonly code: string;
  readonly name: KhTranslatedText;
  readonly accountType: string;
  /** Null when empty: Odoo defaults reconcile to false. */
  readonly reconcile: boolean | null;
  /** Null when empty: Odoo defaults non_trade to false. */
  readonly nonTrade: boolean | null;
}

export interface KhTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: KhTranslatedText;
  readonly countryCode: string;
}

export interface KhFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: KhTranslatedText;
  readonly autoApply: boolean;
  /** Null for the Overseas position, which has no country. */
  readonly countryCode: string | null;
}

export interface KhRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
  /** Null when the CSV cell is empty: Odoo computes the default. */
  readonly useInTaxClosing: boolean | null;
}

export interface KhTaxBundleRow {
  readonly xmlid: string;
  readonly name: KhTranslatedText;
  readonly description: KhTranslatedText | null;
  readonly invoiceLabel: KhTranslatedText | null;
  /** Exact CSV decimal text; every KH tax is a percent tax. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly isWithholdingTax: boolean;
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  /** Taxes this one replaces (`original_tax_ids`; dest = this tax). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly repartitionLines: readonly KhRepartitionBundleRow[];
}

export interface KhBundleCounts {
  readonly accountRows: number;
  readonly accountGroups: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

interface KhRawBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly counts: KhBundleCounts;
  readonly accounts: readonly KhAccountBundleRow[];
  readonly taxGroups: readonly KhTaxGroupBundleRow[];
  readonly fiscalPositions: readonly KhFiscalPositionBundleRow[];
  readonly taxes: readonly KhTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as KhRawBundle;

export const KH_PROVENANCE = bundle.provenance;
export const KH_COUNTS: KhBundleCounts = bundle.counts;
export const KH_ACCOUNTS: readonly KhAccountBundleRow[] = bundle.accounts;
export const KH_TAX_GROUPS: readonly KhTaxGroupBundleRow[] = bundle.taxGroups;
export const KH_FISCAL_POSITIONS: readonly KhFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const KH_TAXES: readonly KhTaxBundleRow[] = bundle.taxes;
export const KH_TAG_NAMES: readonly string[] = bundle.tagNames;
