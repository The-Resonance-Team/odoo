// Croatia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_hr/data/template/account.tax-hr.csv (29 percent taxes,
//     142 repartition lines: the inline first line on each tax row plus
//     continuation rows; 66 distinct repartition tag names; 18 tax-alternative
//     links; 37 tax-to-fiscal-position links; 64 repartition account links)
//   addons/l10n_hr/data/template/account.tax.group-hr.csv (4 groups)
//   addons/l10n_hr/data/template/account.fiscal.position-hr.csv (5 positions)
//   addons/l10n_hr/data/template/account.account-hr.csv (554 accounts)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface HrTranslatedText {
  readonly en_US?: string;
  readonly hr_HR?: string;
}

export interface HrAccountBundleRow {
  readonly xmlid: string;
  /** Six-digit RRIF account code. */
  readonly code: string;
  readonly name: HrTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface HrTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: HrTranslatedText;
  /** ISO code from the country_id xmlid (base.hr -> HR). */
  readonly countryCode: string | null;
}

export interface HrFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: HrTranslatedText;
  readonly sequence: number;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface HrRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface HrTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: HrTranslatedText;
  readonly description: HrTranslatedText | null;
  readonly invoiceLabel: HrTranslatedText | null;
  /** Exact CSV decimal text; percent taxes always carry one. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Taxes this one replaces (original_tax_ids; dest = this tax). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly repartitionLines: readonly HrRepartitionBundleRow[];
}

export interface HrBundleCounts {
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
  readonly accountLinks: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: HrBundleCounts;
  accounts: readonly HrAccountBundleRow[];
  taxGroups: readonly HrTaxGroupBundleRow[];
  fiscalPositions: readonly HrFiscalPositionBundleRow[];
  taxes: readonly HrTaxBundleRow[];
  tagNames: readonly string[];
};

export const HR_PROVENANCE = bundle.provenance;
export const HR_COUNTS = bundle.counts;
export const HR_ACCOUNTS: readonly HrAccountBundleRow[] = bundle.accounts;
export const HR_TAX_GROUPS: readonly HrTaxGroupBundleRow[] = bundle.taxGroups;
export const HR_FISCAL_POSITIONS: readonly HrFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const HR_TAXES: readonly HrTaxBundleRow[] = bundle.taxes;
export const HR_TAG_NAMES: readonly string[] = bundle.tagNames;
