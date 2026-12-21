// Türkiye chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_tr/data/template/account.account-tr.csv (347 accounts)
//   addons/l10n_tr/data/template/account.tax.group-tr.csv (14 tax groups)
//   addons/l10n_tr/data/template/account.tax-tr.csv (44 taxes, 120 repartition
//     lines) and account.fiscal.position-tr.csv (8 fiscal positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate with
// generate/bundle.ts against the pinned commit and re-verify every count.
import rawBundle from './bundle.json';

/** Odoo translated text: the en_US source plus the Turkish translation when shipped. */
export interface TrTranslatedText {
  readonly en_US?: string;
  readonly tr_TR?: string;
}

export interface TrAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly name: TrTranslatedText;
  readonly code: string;
  readonly accountType: string;
  /** account.account.tag xmlids declared by the CSV (none in this chart). */
  readonly tagXmlids: readonly string[];
  readonly active: boolean | null;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface TrTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: TrTranslatedText;
  readonly countryCode: string | null;
}

export interface TrFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TrTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
}

export interface TrRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface TrTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: TrTranslatedText;
  readonly description: TrTranslatedText | null;
  readonly invoiceLabel: TrTranslatedText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  /** The TR tax CSV has no active column; Odoo's default true applies. */
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly priceIncludeOverride: string | null;
  /** The TR tax CSV has no include_base_amount column: Odoo default false. */
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly TrRepartitionBundleRow[];
}

interface TrRawBundle {
  readonly provenance: {
    readonly module: string;
    readonly template: string;
    readonly odooCommit: string;
    readonly sources: readonly string[];
  };
  readonly accounts: readonly TrAccountBundleRow[];
  readonly taxGroups: readonly TrTaxGroupBundleRow[];
  readonly fiscalPositions: readonly TrFiscalPositionBundleRow[];
  readonly taxes: readonly TrTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as TrRawBundle;

export const TR_PROVENANCE = bundle.provenance;
export const TR_ACCOUNTS: readonly TrAccountBundleRow[] = bundle.accounts;
export const TR_TAX_GROUPS: readonly TrTaxGroupBundleRow[] = bundle.taxGroups;
export const TR_FISCAL_POSITIONS: readonly TrFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const TR_TAXES: readonly TrTaxBundleRow[] = bundle.taxes;
/** Distinct tax-tag names across every repartition line, in first-seen order. */
export const TR_TAG_NAMES: readonly string[] = bundle.tagNames;

export interface TrBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly filiationLinks: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

export function trBundleCounts(
  accounts: readonly TrAccountBundleRow[] = TR_ACCOUNTS,
  taxGroups: readonly TrTaxGroupBundleRow[] = TR_TAX_GROUPS,
  fiscalPositions: readonly TrFiscalPositionBundleRow[] = TR_FISCAL_POSITIONS,
  taxes: readonly TrTaxBundleRow[] = TR_TAXES,
  tagNames: readonly string[] = TR_TAG_NAMES,
): TrBundleCounts {
  return {
    accounts: accounts.length,
    taxGroups: taxGroups.length,
    fiscalPositions: fiscalPositions.length,
    taxes: taxes.length,
    percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
    groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
    repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
    tagNames: tagNames.length,
    filiationLinks: taxes.reduce((sum, tax) => sum + tax.childrenTaxXmlids.length, 0),
    alternativeLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
    fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  };
}

/**
 * Accounts referenced by tax repartition lines plus all their ancestors,
 * parents first. Odoo creates the whole parent chain of a referenced account
 * (chart_template.py account creation), so a loader must too.
 */
export function trTaxAccountClosure(
  taxes: readonly TrTaxBundleRow[] = TR_TAXES,
  accounts: readonly TrAccountBundleRow[] = TR_ACCOUNTS,
): readonly TrAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((account) => [account.xmlid, account]));
  const needed = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      let current: string | null = line.accountXmlid;
      while (current && !needed.has(current)) {
        needed.add(current);
        current = byXmlid.get(current)?.parentXmlid ?? null;
      }
    }
  }
  const ordered: TrAccountBundleRow[] = [];
  const visited = new Set<string>();
  const visit = (xmlid: string): void => {
    if (visited.has(xmlid)) return;
    visited.add(xmlid);
    const row = byXmlid.get(xmlid);
    if (!row) return;
    if (row.parentXmlid) visit(row.parentXmlid);
    ordered.push(row);
  };
  for (const account of accounts) {
    if (needed.has(account.xmlid)) visit(account.xmlid);
  }
  return ordered;
}
