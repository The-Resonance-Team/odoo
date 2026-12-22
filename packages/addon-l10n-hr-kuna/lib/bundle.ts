// Croatia-Kuna chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_hr_kuna/data/template/account.tax-hr_kuna.csv (33 percent taxes,
//     140 repartition lines: the inline first line on each tax row plus
//     continuation rows; 30 distinct repartition tag names; 5 tax-alternative
//     links; 33 tax-to-fiscal-position links; 52 repartition account links)
//   addons/l10n_hr_kuna/data/template/account.tax.group-hr_kuna.csv (5 groups)
//   addons/l10n_hr_kuna/data/template/account.fiscal.position-hr_kuna.csv
//     (4 positions, 3 account mappings)
//   addons/l10n_hr_kuna/data/template/account.account-hr_kuna.csv (1674 accounts)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A text field as stored by Odoo: the base language is en_US, hr_HR is a translation. */
export interface KunaTranslatedText {
  readonly en_US?: string;
  readonly hr_HR?: string;
}

export interface KunaAccountBundleRow {
  readonly xmlid: string;
  /** RRIF account code as written in the CSV; Odoo pads it to codeDigits on load. */
  readonly code: string;
  readonly name: KunaTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface KunaTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: KunaTranslatedText;
  /** ISO code from the country_id xmlid (base.hr -> HR). */
  readonly countryCode: string | null;
}

/** One account_ids row of a fiscal position (account_src_id -> account_dest_id). */
export interface KunaFiscalPositionAccountMapping {
  readonly sourceXmlid: string;
  readonly destinationXmlid: string;
}

export interface KunaFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: KunaTranslatedText;
  readonly sequence: number;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
  readonly accountMappings: readonly KunaFiscalPositionAccountMapping[];
}

export interface KunaRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface KunaTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: KunaTranslatedText;
  readonly description: KunaTranslatedText | null;
  readonly invoiceLabel: KunaTranslatedText | null;
  /** Exact CSV decimal text; percent taxes always carry one. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Taxes this one replaces (original_tax_ids; dest = this tax). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly repartitionLines: readonly KunaRepartitionBundleRow[];
}

export interface KunaBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountLinks: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
  readonly accountLinks: number;
}

export interface KunaBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
  readonly reportXml: string;
}

const bundle = rawBundle as {
  provenance: KunaBundleProvenance;
  counts: KunaBundleCounts;
  accounts: readonly KunaAccountBundleRow[];
  taxGroups: readonly KunaTaxGroupBundleRow[];
  fiscalPositions: readonly KunaFiscalPositionBundleRow[];
  taxes: readonly KunaTaxBundleRow[];
  tagNames: readonly string[];
};

export const KUNA_PROVENANCE: KunaBundleProvenance = bundle.provenance;
export const KUNA_COUNTS: KunaBundleCounts = bundle.counts;
export const KUNA_ACCOUNTS: readonly KunaAccountBundleRow[] = bundle.accounts;
export const KUNA_TAX_GROUPS: readonly KunaTaxGroupBundleRow[] = bundle.taxGroups;
export const KUNA_FISCAL_POSITIONS: readonly KunaFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const KUNA_TAXES: readonly KunaTaxBundleRow[] = bundle.taxes;
export const KUNA_TAG_NAMES: readonly string[] = bundle.tagNames;
