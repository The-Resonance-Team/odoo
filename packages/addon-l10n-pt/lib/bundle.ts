// Portugal chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_pt/data/template/account.account-pt.csv (642 accounts)
//   addons/l10n_pt/data/template/account.tax.group-pt.csv (10 tax groups)
//   addons/l10n_pt/data/template/account.tax-pt.csv
//     (43 percent taxes, 208 repartition lines)
//   addons/l10n_pt/data/template/account.fiscal.position-pt.csv (4 positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running
// generate/bundle.ts against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Odoo translated text: the en_US source plus the Portuguese translation when the CSV has one. */
export interface PtTranslatedText {
  readonly en_US?: string;
  readonly pt_PT?: string;
}

/** One account.account row of account.account-pt.csv. */
export interface PtAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  /** The l10n_pt_taxonomy_code Integer field (sidecar AccountAccountL10nPt). */
  readonly taxonomyCode: number | null;
  readonly name: PtTranslatedText;
  readonly accountType: string;
  /** Odoo Boolean cell; null means the column was empty (Odoo default False). */
  readonly reconcile: boolean | null;
  /** Odoo Boolean cell; null means the column was empty (Odoo default False). */
  readonly nonTrade: boolean | null;
}

/** One account.tax.group row of account.tax.group-pt.csv. */
export interface PtTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: PtTranslatedText;
  /** country_id xmlid; empty in the CSV means the company country applies at load time. */
  readonly countryXmlid: string | null;
  readonly countryCode: string | null;
}

/** One account.tax.repartition.line row, grouped under its tax by the CSV slash paths. */
export interface PtRepartitionBundleRow {
  /** Exact CSV decimal text. */
  readonly factorPercent: string;
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One account.tax row of account.tax-pt.csv with its repartition lines. */
export interface PtTaxBundleRow {
  readonly xmlid: string;
  readonly name: PtTranslatedText;
  readonly description: PtTranslatedText | null;
  readonly invoiceLabel: PtTranslatedText | null;
  readonly sequence: number;
  /** Exact CSV decimal text; null when the column is empty (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Odoo Boolean default True when the CSV cell is empty. */
  readonly active: boolean;
  readonly taxScope: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly PtRepartitionBundleRow[];
}

/** One account.fiscal.position row of account.fiscal.position-pt.csv. */
export interface PtFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: PtTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
}

/** Row totals the generator asserts against the pinned source. */
export interface PtBundleCounts {
  readonly accounts: number;
  readonly accountCodes: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly saleTaxes: number;
  readonly purchaseTaxes: number;
  readonly percentTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionLinks: number;
  readonly taxAlternatives: number;
}

interface PtRawBundle {
  readonly counts: PtBundleCounts;
  readonly accounts: readonly PtAccountBundleRow[];
  readonly taxGroups: readonly PtTaxGroupBundleRow[];
  readonly taxes: readonly PtTaxBundleRow[];
  readonly fiscalPositions: readonly PtFiscalPositionBundleRow[];
}

const bundle = rawBundle as unknown as PtRawBundle;

export const PT_ACCOUNTS: readonly PtAccountBundleRow[] = bundle.accounts;
export const PT_TAX_GROUPS: readonly PtTaxGroupBundleRow[] = bundle.taxGroups;
export const PT_TAXES: readonly PtTaxBundleRow[] = bundle.taxes;
export const PT_FISCAL_POSITIONS: readonly PtFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const PT_COUNTS: PtBundleCounts = bundle.counts;
