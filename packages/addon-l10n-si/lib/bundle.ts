// Slovenian chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_si/data/template/account.account-si.csv (607 accounts,
//     codes padded to code_digits '6', every name has a sl translation)
//   addons/l10n_si/data/template/account.tax.group-si.csv (8 groups, all on
//     base.si)
//   addons/l10n_si/data/template/account.fiscal.position-si.csv (5 positions,
//     15 account source/destination pairs)
//   addons/l10n_si/data/template/account.tax-si.csv (57 percent taxes,
//     256 repartition lines, 73 distinct tax tag names, 133 fiscal-position
//     links, 21 original-tax links, 3 invoice legal notes)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface SiTranslatedText {
  readonly en_US: string;
  readonly sl?: string;
}

export interface SiAccountBundleRow {
  readonly xmlid: string;
  /** Six-digit code (template code_digits '6'). */
  readonly code: string;
  readonly accountType: string;
  readonly name: SiTranslatedText;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly parentXmlid: string | null;
}

export interface SiTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: SiTranslatedText;
  readonly countryCode: string;
}

export interface SiFiscalPositionAccountPair {
  readonly sourceXmlid: string;
  readonly destinationXmlid: string;
}

export interface SiFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: SiTranslatedText;
  readonly sequence: number;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
  readonly accountPairs: readonly SiFiscalPositionAccountPair[];
}

export interface SiRepartitionBundleRow {
  readonly factorPercent: string;
  readonly repartitionType: string;
  readonly documentType: string;
  /** Tax tag names (account.account.tag.name), not xmlids. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface SiTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly invoiceLabel: SiTranslatedText | null;
  readonly description: SiTranslatedText | null;
  readonly name: SiTranslatedText;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly repartitionLines: readonly SiRepartitionBundleRow[];
}

export interface SiBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountPairs: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly taxTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly invoiceLegalNotes: number;
  readonly translatedAccountNames: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: SiBundleCounts;
  taxTagNames: readonly string[];
  accounts: readonly SiAccountBundleRow[];
  taxGroups: readonly SiTaxGroupBundleRow[];
  fiscalPositions: readonly SiFiscalPositionBundleRow[];
  taxes: readonly SiTaxBundleRow[];
};

export const SI_PROVENANCE = bundle.provenance;
export const SI_COUNTS: SiBundleCounts = bundle.counts;
export const SI_TAX_TAG_NAMES: readonly string[] = bundle.taxTagNames;
export const SI_ACCOUNTS: readonly SiAccountBundleRow[] = bundle.accounts;
export const SI_TAX_GROUPS: readonly SiTaxGroupBundleRow[] = bundle.taxGroups;
export const SI_FISCAL_POSITIONS: readonly SiFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const SI_TAXES: readonly SiTaxBundleRow[] = bundle.taxes;
