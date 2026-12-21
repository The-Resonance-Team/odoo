// Israel chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_il/data/template/account.account-il.csv (96 rows: 10 parent
//     range groups + 86 active accounts)
//   addons/l10n_il/data/template/account.tax.group-il.csv (4 groups)
//   addons/l10n_il/data/template/account.fiscal.position-il.csv (6 positions)
//   addons/l10n_il/data/template/account.tax-il.csv (13 taxes, 58 repartition
//     lines: ten 4-line taxes, three 6-line taxes)
//   addons/l10n_il/data/account_account_tag.xml (5 account tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translated char value; Odoo stores one jsonb entry per language. */
export interface IlTranslatedText {
  readonly en_US?: string;
  readonly he_IL?: string;
}

/** One account.account.tag record from account_account_tag.xml. */
export interface IlAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: IlTranslatedText;
}

/**
 * One account.account template row. `null` means the CSV leaves the column
 * empty, so Odoo's field default or compute applies (active defaults true,
 * reconcile is precomputed from the account type).
 */
export interface IlAccountBundleRow {
  readonly xmlid: string;
  readonly name: IlTranslatedText;
  /** Six digits for active accounts; a range such as '100100-100499' for inactive groups. */
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  /** Account tags by xmlid; entries outside l10n_il belong to the account module. */
  readonly tagXmlids: readonly string[];
}

export interface IlTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: IlTranslatedText;
  readonly countryCode: string | null;
}

/** One fiscal position; the CSV sets no account or tax mapping. */
export interface IlFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV column is empty. */
  readonly sequence: number;
  readonly name: IlTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
}

/** One account.tax.repartition.line template command. */
export interface IlRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  /** null when the CSV does not set it (Odoo's compute applies). */
  readonly useInTaxClosing: boolean | null;
  /** Tax tag names (account.account.tag.name), not xmlids. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface IlTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: IlTranslatedText;
  readonly description: IlTranslatedText | null;
  readonly invoiceLabel: IlTranslatedText | null;
  readonly amount: string | null;
  /** Odoo's default is 'percent'; the one 'division' tax is the import line. */
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly IlRepartitionBundleRow[];
}

export interface IlBundleCounts {
  readonly accounts: number;
  readonly accountGroups: number;
  readonly accountTags: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly divisionTaxes: number;
  readonly repartitionLines: number;
  readonly taxTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

export interface IlBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

const bundle = rawBundle as {
  provenance: IlBundleProvenance;
  counts: IlBundleCounts;
  accountTags: readonly IlAccountTagBundleRow[];
  accounts: readonly IlAccountBundleRow[];
  taxGroups: readonly IlTaxGroupBundleRow[];
  fiscalPositions: readonly IlFiscalPositionBundleRow[];
  taxes: readonly IlTaxBundleRow[];
};

export const IL_PROVENANCE: IlBundleProvenance = bundle.provenance;
export const IL_COUNTS: IlBundleCounts = bundle.counts;
export const IL_ACCOUNT_TAGS: readonly IlAccountTagBundleRow[] = bundle.accountTags;
export const IL_ACCOUNTS: readonly IlAccountBundleRow[] = bundle.accounts;
export const IL_TAX_GROUPS: readonly IlTaxGroupBundleRow[] = bundle.taxGroups;
export const IL_FISCAL_POSITIONS: readonly IlFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const IL_TAXES: readonly IlTaxBundleRow[] = bundle.taxes;

/** Distinct tax tag names carried by the tax repartition lines, sorted. */
export const IL_TAX_TAG_NAMES: readonly string[] = [
  ...new Set(IL_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
].sort();
