// North Macedonia chart and tax deployment bundle (generated once; never
// reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_mk/data/template/account.account-mk.csv (432 accounts)
//   addons/l10n_mk/data/template/account.tax.group-mk.csv (4 tax groups)
//   addons/l10n_mk/data/template/account.tax-mk.csv (8 taxes, 36 repartition
//     lines across 8 tax records plus continuation rows)
//   addons/l10n_mk/data/template/account.fiscal.position-mk.csv (2 positions,
//     11 account mappings)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate with generate/bundle.ts against
// the pinned checkout.
import rawBundle from './bundle.json';

/**
 * Translated text keyed by the Odoo translation suffix used in the data file.
 * `en_US` is the source value; `mk` and `ru` are the literal `@mk`/`@ru`
 * columns. The res.lang code for Macedonian is `mk_MK`, not `mk`; whether
 * Odoo resolves the short suffix is not claimed here.
 */
export interface MkTranslatedText {
  readonly en_US?: string;
  readonly mk?: string;
  readonly ru?: string;
}

export interface MkAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: MkTranslatedText;
  readonly accountType: string;
  /** account.account.reconcile from the CSV (the MK chart sets it False). */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface MkTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: MkTranslatedText;
  /** ISO code from the `base.<cc>` country xmlid; null when unset. */
  readonly countryCode: string | null;
}

export interface MkRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Tag names after splitting the CSV on the `||` delimiter. */
  readonly tagNames: readonly string[];
  /**
   * Exact CSV decimal text; null means the column is empty, so Odoo's
   * field default (100) applies.
   */
  readonly factorPercent: string | null;
  readonly accountXmlid: string | null;
}

export interface MkTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly description: MkTranslatedText;
  readonly invoiceLabel: MkTranslatedText;
  readonly name: MkTranslatedText;
  /** Exact CSV decimal text (Odoo `amount`). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly MkRepartitionBundleRow[];
}

export interface MkFiscalPositionAccountBundleRow {
  readonly sourceXmlid: string;
  readonly destXmlid: string;
}

export interface MkFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MkTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
  readonly accountMappings: readonly MkFiscalPositionAccountBundleRow[];
}

interface MkRawBundle {
  readonly accounts: readonly MkAccountBundleRow[];
  readonly taxGroups: readonly MkTaxGroupBundleRow[];
  readonly taxes: readonly MkTaxBundleRow[];
  readonly fiscalPositions: readonly MkFiscalPositionBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as MkRawBundle;

/** Every account row of account.account-mk.csv, in CSV order. */
export const MK_ACCOUNTS: readonly MkAccountBundleRow[] = bundle.accounts;
export const MK_TAX_GROUPS: readonly MkTaxGroupBundleRow[] = bundle.taxGroups;
export const MK_TAXES: readonly MkTaxBundleRow[] = bundle.taxes;
export const MK_FISCAL_POSITIONS: readonly MkFiscalPositionBundleRow[] = bundle.fiscalPositions;
/** Distinct repartition tag names, first-seen order. */
export const MK_TAG_NAMES: readonly string[] = bundle.tagNames;
