// Estonia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts from:
//   addons/l10n_ee/data/template/account.account-ee.csv (212 accounts)
//   addons/l10n_ee/data/template/account.tax.group-ee.csv (7 groups)
//   addons/l10n_ee/data/template/account.fiscal.position-ee.csv
//     (4 positions; 6 account mappings)
//   addons/l10n_ee/data/template/account.tax-ee.csv
//     (62 taxes; 290 repartition lines; 34 tag names; 65 tax-alternative
//      links; 105 tax-to-fiscal-position links; 9 KMD INF coded taxes)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface.
import rawBundle from './bundle.json';

/** Odoo translated text: the en_US msgid and the et.po et_EE msgstr. */
export interface EeTranslatedText {
  readonly en_US?: string;
  readonly et_EE?: string;
}

export interface EeAccountBundleRow {
  readonly xmlid: string;
  readonly name: EeTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface EeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: EeTranslatedText;
  /** base.ee -> EE. */
  readonly countryCode: string;
}

export interface EeFiscalPositionAccountMapping {
  readonly srcXmlid: string;
  readonly destXmlid: string;
}

export interface EeFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: EeTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** base.ee -> EE; null when the position targets a country group. */
  readonly countryCode: string | null;
  /** account.europe_vat for the EU positions. */
  readonly countryGroupXmlid: string | null;
  readonly accountMappings: readonly EeFiscalPositionAccountMapping[];
}

export interface EeRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface EeTaxBundleRow {
  readonly xmlid: string;
  readonly name: EeTranslatedText;
  readonly description: EeTranslatedText | null;
  readonly invoiceLegalNotes: EeTranslatedText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  /** Odoo default 1. */
  readonly sequence: number;
  /** Odoo default true; the EE CSV deactivates some taxes with False. */
  readonly active: boolean;
  /**
   * account_tax.l10n_ee_kmd_inf_code, stored by the AccountTaxL10nEe sidecar
   * (l10n_ee/models/account_tax.py:7-17). One of 1, 2, 11, 12 or null.
   */
  readonly kmdInfCode: string | null;
  readonly taxGroupXmlid: string | null;
  /** Taxes this one replaces (original_tax_ids: dest = this tax). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly repartitionLines: readonly EeRepartitionBundleRow[];
}

export interface EeBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountMappings: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
  readonly kmdInfCodedTaxes: number;
}

export interface EeBundleProvenance {
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

const bundle = rawBundle as unknown as {
  provenance: EeBundleProvenance;
  counts: EeBundleCounts;
  accounts: readonly EeAccountBundleRow[];
  taxGroups: readonly EeTaxGroupBundleRow[];
  fiscalPositions: readonly EeFiscalPositionBundleRow[];
  taxes: readonly EeTaxBundleRow[];
  tagNames: readonly string[];
};

export const EE_PROVENANCE: EeBundleProvenance = bundle.provenance;
export const EE_COUNTS: EeBundleCounts = bundle.counts;
export const EE_ACCOUNTS: readonly EeAccountBundleRow[] = bundle.accounts;
export const EE_TAX_GROUPS: readonly EeTaxGroupBundleRow[] = bundle.taxGroups;
export const EE_FISCAL_POSITIONS: readonly EeFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const EE_TAXES: readonly EeTaxBundleRow[] = bundle.taxes;
export const EE_TAG_NAMES: readonly string[] = bundle.tagNames;
