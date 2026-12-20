// Dominican Republic chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts from the l10n_do template CSVs:
//   account.account-do.csv (377 rows, 8-digit codes)
//   account.tax-do.csv (46 taxes: 39 percent + 7 group; 156 repartition lines)
//   account.tax.group-do.csv (15 groups)
//   account.fiscal.position-do.csv (11 positions, 3 account remap links)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface DoTranslatedText {
  readonly en_US?: string;
  readonly es?: string;
}

export interface DoAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  /** Null is the Odoo default (True); the CSV writes it explicitly. */
  readonly active: boolean | null;
  readonly code: string | null;
  readonly name: DoTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
}

export interface DoTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: DoTranslatedText;
  readonly countryCode: string;
}

export interface DoFiscalPositionAccountLink {
  readonly sourceXmlid: string;
  readonly destinationXmlid: string;
}

export interface DoFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: DoTranslatedText;
  readonly countryCode: string | null;
  readonly accountLinks: readonly DoFiscalPositionAccountLink[];
}

export interface DoRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** account.tax.repartition.line.factor_percent defaults to 100. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface DoTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: DoTranslatedText;
  readonly description: DoTranslatedText | null;
  readonly invoiceLabel: DoTranslatedText | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly active: boolean | null;
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly isrType: string | null;
  readonly repartitionLines: readonly DoRepartitionBundleRow[];
}

export interface DoBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountLinks: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly childTaxLinks: number;
  readonly originalTaxLinks: number;
  readonly isrTypedTaxes: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: DoBundleCounts;
  accounts: readonly DoAccountBundleRow[];
  taxGroups: readonly DoTaxGroupBundleRow[];
  fiscalPositions: readonly DoFiscalPositionBundleRow[];
  taxes: readonly DoTaxBundleRow[];
};

export const DO_PROVENANCE = bundle.provenance;
export const DO_COUNTS = bundle.counts;
export const DO_ACCOUNTS: readonly DoAccountBundleRow[] = bundle.accounts;
export const DO_TAX_GROUPS: readonly DoTaxGroupBundleRow[] = bundle.taxGroups;
export const DO_FISCAL_POSITIONS: readonly DoFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const DO_TAXES: readonly DoTaxBundleRow[] = bundle.taxes;

const accountByXmlid = new Map(DO_ACCOUNTS.map((row) => [row.xmlid, row]));
const taxByXmlid = new Map(DO_TAXES.map((row) => [row.xmlid, row]));
const taxGroupByXmlid = new Map(DO_TAX_GROUPS.map((row) => [row.xmlid, row]));

/** One account bundle row by its l10n_do xmlid, or null. */
export function doAccount(xmlid: string): DoAccountBundleRow | null {
  return accountByXmlid.get(xmlid) ?? null;
}

/** One tax bundle row by its l10n_do xmlid, or null. */
export function doTax(xmlid: string): DoTaxBundleRow | null {
  return taxByXmlid.get(xmlid) ?? null;
}

/** One tax group bundle row by its l10n_do xmlid, or null. */
export function doTaxGroup(xmlid: string): DoTaxGroupBundleRow | null {
  return taxGroupByXmlid.get(xmlid) ?? null;
}

/**
 * The accounts the tax repartition lines reference, deduplicated and in bundle
 * order: the pure closure a chart loader would have to create for the taxes.
 */
export function doTaxAccountClosure(): readonly DoAccountBundleRow[] {
  const referenced = new Set<string>();
  for (const tax of DO_TAXES) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) referenced.add(line.accountXmlid);
    }
  }
  return DO_ACCOUNTS.filter((row) => referenced.has(row.xmlid));
}

/** Every tax tag name the repartition lines carry, deduplicated and sorted. */
export function doTaxTagNames(): readonly string[] {
  const names = new Set<string>();
  for (const tax of DO_TAXES) {
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) names.add(tag);
    }
  }
  return [...names].sort();
}
