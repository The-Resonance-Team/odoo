// Thailand chart data bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts from addons/l10n_th/data/template/:
//   account.tax-th.csv (48 taxes, 194 repartition lines, 128 tag names,
//     74 fiscal-position links, 0 group taxes)
//   account.tax.group-th.csv (9 groups)
//   account.fiscal.position-th.csv (5 positions)
//   account.account-th.csv (145 accounts)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface ThTranslatedText {
  readonly en_US?: string;
  readonly th_TH?: string;
}

export interface ThAccountBundleRow {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: ThTranslatedText;
  readonly description: ThTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly tagXmlids: readonly string[];
}

export interface ThTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: ThTranslatedText;
  readonly countryCode: string;
  readonly sequence: number;
}

export interface ThFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: ThTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
}

export interface ThRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface ThTaxBundleRow {
  readonly xmlid: string;
  readonly name: ThTranslatedText;
  readonly description: ThTranslatedText;
  readonly invoiceLabel: ThTranslatedText;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly isWithholdingTax: boolean;
  readonly taxScope: string | null;
  readonly active: boolean | null;
  readonly includeBaseAmount: boolean;
  readonly isBaseAffected: boolean | null;
  readonly taxExigibility: string | null;
  readonly priceIncludeOverride: string | null;
  readonly cashBasisTransitionAccountXmlid: string | null;
  readonly sequence: number | null;
  readonly incomeTaxType: string | null;
  readonly repartitionLines: readonly ThRepartitionBundleRow[];
}

export interface ThBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly reportColumns: number;
  readonly reportLines: number;
  readonly reportExpressions: number;
}

export interface ThReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: ThBundleCounts;
  reportCounts: ThReportCounts;
  accounts: readonly ThAccountBundleRow[];
  taxGroups: readonly ThTaxGroupBundleRow[];
  fiscalPositions: readonly ThFiscalPositionBundleRow[];
  taxes: readonly ThTaxBundleRow[];
};

export const TH_PROVENANCE = bundle.provenance;
export const TH_COUNTS = bundle.counts;
export const TH_REPORT_COUNTS = bundle.reportCounts;
export const TH_ACCOUNTS: readonly ThAccountBundleRow[] = bundle.accounts;
export const TH_TAX_GROUPS: readonly ThTaxGroupBundleRow[] = bundle.taxGroups;
export const TH_FISCAL_POSITIONS: readonly ThFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const TH_TAXES: readonly ThTaxBundleRow[] = bundle.taxes;

/** The template tax with this xmlid, or undefined (the CSV is the only source). */
export function thTaxByXmlid(xmlid: string): ThTaxBundleRow | undefined {
  return TH_TAXES.find((tax) => tax.xmlid === xmlid);
}

/** The template account with this xmlid, or undefined. */
export function thAccountByXmlid(xmlid: string): ThAccountBundleRow | undefined {
  return TH_ACCOUNTS.find((account) => account.xmlid === xmlid);
}

/** The template tax group with this xmlid, or undefined. */
export function thTaxGroupByXmlid(xmlid: string): ThTaxGroupBundleRow | undefined {
  return TH_TAX_GROUPS.find((group) => group.xmlid === xmlid);
}

/** The template fiscal position with this xmlid, or undefined. */
export function thFiscalPositionByXmlid(xmlid: string): ThFiscalPositionBundleRow | undefined {
  return TH_FISCAL_POSITIONS.find((position) => position.xmlid === xmlid);
}
