// Brazilian chart deployment data (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20 @67611077d3ee),
// addons/l10n_br/data/template/*-br.csv by generate/chart-bundle.ts. The data
// lives in chart-bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Loading the rows into account, tax,
// fiscal-position and depreciation records is the ledger's job and is not
// ported here.

import rawChart from './chart-bundle.json';

export interface BrTranslatedText {
  readonly en_US?: string;
  readonly pt_BR?: string;
}

/** One `account.account` template row (account.account-br.csv). */
export interface BrAccountBundleRow {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: BrTranslatedText;
  readonly description: BrTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly depreciationModelXmlid: string | null;
}

/** One `account.tax.group` template row (account.tax.group-br.csv). */
export interface BrTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: BrTranslatedText;
  readonly countryCode: string | null;
}

/** One `account.depreciation.model` template row. */
export interface BrDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number | null;
  readonly methodPeriod: number | null;
  readonly methodProgressFactor: number | null;
}

/** One `account.fiscal.position` template row with its account mappings. */
export interface BrFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BrTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  /** `l10n_br_fp_type`: internal, ss_nnm, interstate or null. */
  readonly fpType: string | null;
  readonly accountLinks: readonly { readonly srcXmlid: string; readonly destXmlid: string }[];
}

/** One tax repartition line (the `repartition_line_ids/*` columns of a tax row). */
export interface BrRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Tax tag names, split on Odoo's '||' delimiter. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One `account.tax` template row with its repartition lines. */
export interface BrTaxBundleRow {
  readonly xmlid: string;
  readonly active: boolean | null;
  readonly name: BrTranslatedText;
  readonly description: BrTranslatedText;
  readonly invoiceLabel: BrTranslatedText | null;
  readonly amount: number | null;
  readonly typeTaxUse: string;
  readonly priceIncludeOverride: string | null;
  readonly taxDiscount: boolean | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly BrRepartitionBundleRow[];
}

export interface BrBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly depreciationModels: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountLinks: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

export interface BrBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

export interface BrChartBundle {
  readonly provenance: BrBundleProvenance;
  readonly counts: BrBundleCounts;
  readonly accounts: readonly BrAccountBundleRow[];
  readonly taxGroups: readonly BrTaxGroupBundleRow[];
  readonly depreciationModels: readonly BrDepreciationModelBundleRow[];
  readonly fiscalPositions: readonly BrFiscalPositionBundleRow[];
  readonly taxes: readonly BrTaxBundleRow[];
}

export const BR_CHART: BrChartBundle = rawChart as unknown as BrChartBundle;
export const BR_ACCOUNTS: readonly BrAccountBundleRow[] = BR_CHART.accounts;
export const BR_TAX_GROUPS: readonly BrTaxGroupBundleRow[] = BR_CHART.taxGroups;
export const BR_DEPRECIATION_MODELS: readonly BrDepreciationModelBundleRow[] =
  BR_CHART.depreciationModels;
export const BR_FISCAL_POSITIONS: readonly BrFiscalPositionBundleRow[] = BR_CHART.fiscalPositions;
export const BR_TAXES: readonly BrTaxBundleRow[] = BR_CHART.taxes;
export const BR_COUNTS: BrBundleCounts = BR_CHART.counts;
export const BR_PROVENANCE: BrBundleProvenance = BR_CHART.provenance;
