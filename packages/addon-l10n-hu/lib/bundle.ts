// Hungary chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_hu/data/template/account.tax-hu.csv
//     (48 taxes, all percent; 220 repartition lines counting the inline first
//     line on each tax row plus continuation rows; 38 distinct tag names;
//     34 tax-alternative links; 59 tax-to-fiscal-position links)
//   addons/l10n_hu/data/template/account.tax.group-hu.csv (5 groups)
//   addons/l10n_hu/data/template/account.fiscal.position-hu.csv (5 positions)
//   addons/l10n_hu/data/template/account.account-hu.csv (390 accounts)
//   addons/l10n_hu/data/account_tax_report_data.xml is NOT parsed here: it
//     holds only account.report rows, so it contributes no tax tags. Its
//     structure is lib/report.ts.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Odoo translations of this data use the en_US source and hu_HU (column suffix @hu). */
export interface HuTranslatedText {
  readonly en_US?: string;
  readonly hu_HU?: string;
}

export interface HuAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: HuTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface HuTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: HuTranslatedText;
  readonly countryCode: string;
}

export interface HuFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: HuTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Null when the position has no country (EU or outside-EU positions). */
  readonly countryCode: string | null;
  /** `country_group_id`; account.europe_vat for the EU positions. */
  readonly countryGroupXmlid: string | null;
}

export interface HuRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  /** Explicit CSV value; null means Odoo computes it. */
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface HuTaxBundleRow {
  readonly xmlid: string;
  /** CSV sequence; null when the row has none (Odoo default 0). */
  readonly sequence: number | null;
  readonly name: HuTranslatedText;
  readonly description: HuTranslatedText | null;
  readonly invoiceLabel: HuTranslatedText | null;
  readonly taxScope: string | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Taxes this one replaces (`original_tax_ids`; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly HuRepartitionBundleRow[];
}

export interface HuBundleCounts {
  readonly accountRows: number;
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

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: HuBundleCounts;
  accounts: readonly HuAccountBundleRow[];
  taxGroups: readonly HuTaxGroupBundleRow[];
  fiscalPositions: readonly HuFiscalPositionBundleRow[];
  taxes: readonly HuTaxBundleRow[];
  tagNames: readonly string[];
};

export const HU_PROVENANCE = bundle.provenance;
export const HU_COUNTS = bundle.counts;
export const HU_ACCOUNTS: readonly HuAccountBundleRow[] = bundle.accounts;
export const HU_TAX_GROUPS: readonly HuTaxGroupBundleRow[] = bundle.taxGroups;
export const HU_FISCAL_POSITIONS: readonly HuFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const HU_TAXES: readonly HuTaxBundleRow[] = bundle.taxes;
export const HU_TAG_NAMES: readonly string[] = bundle.tagNames;
