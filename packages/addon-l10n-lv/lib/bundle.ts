// Latvia chart bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_lv/data/template/account.account-lv.csv (244 accounts, all
//     with a 4-digit code, no account tag links)
//   addons/l10n_lv/data/template/account.tax.group-lv.csv (5 tax groups)
//   addons/l10n_lv/data/template/account.tax-lv.csv (30 percent taxes; 142
//     repartition lines counting the inline first line on each tax row plus
//     112 continuation rows; 184 tag-name links over 31 distinct names; 47
//     fiscal-position links; 26 original-tax links)
//   addons/l10n_lv/data/template/account.fiscal.position-lv.csv (4 positions)
//   addons/l10n_lv/data/account.account.tag.csv (32 declared tax tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface LvTranslatedText {
  readonly en_US?: string;
  readonly lv_LV?: string;
}

export interface LvAccountBundleRow {
  readonly xmlid: string;
  readonly name: LvTranslatedText;
  /** Four digits per code_digits '4', never padded by this package. */
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface LvTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: LvTranslatedText;
  readonly countryCode: string;
}

export interface LvFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: LvTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface LvTagBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly applicability: string;
  readonly countryCode: string;
}

export interface LvRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text. */
  readonly factorPercent: string;
  /** Tax tag names after Odoo's '||' split and whitespace normalization. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface LvTaxBundleRow {
  readonly xmlid: string;
  readonly name: LvTranslatedText;
  readonly description: LvTranslatedText | null;
  /** Not translatable: the CSV has no invoice_legal_notes@lv column. */
  readonly invoiceLegalNotes: string | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  /** The CSV has no include_base_amount column: Odoo's False default. */
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly LvRepartitionBundleRow[];
}

export interface LvBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly tags: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNameLinks: number;
  readonly distinctTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface LvRawBundle {
  readonly provenance: {
    readonly module: string;
    readonly template: string;
    readonly odooCommit: string;
    readonly sources: readonly string[];
  };
  readonly counts: LvBundleCounts;
  readonly accounts: readonly LvAccountBundleRow[];
  readonly taxGroups: readonly LvTaxGroupBundleRow[];
  readonly fiscalPositions: readonly LvFiscalPositionBundleRow[];
  readonly tags: readonly LvTagBundleRow[];
  readonly taxes: readonly LvTaxBundleRow[];
}

const bundle = rawBundle as unknown as LvRawBundle;

/** Pinned odoo-old commit and the l10n_lv files the data was generated from. */
export const LV_PROVENANCE = bundle.provenance;
export const LV_COUNTS: LvBundleCounts = bundle.counts;
export const LV_ACCOUNTS: readonly LvAccountBundleRow[] = bundle.accounts;
export const LV_TAX_GROUPS: readonly LvTaxGroupBundleRow[] = bundle.taxGroups;
export const LV_FISCAL_POSITIONS: readonly LvFiscalPositionBundleRow[] = bundle.fiscalPositions;
/** account.account.tag rows declared by the addon's own CSV (taxes applicability). */
export const LV_TAGS: readonly LvTagBundleRow[] = bundle.tags;
export const LV_TAXES: readonly LvTaxBundleRow[] = bundle.taxes;
