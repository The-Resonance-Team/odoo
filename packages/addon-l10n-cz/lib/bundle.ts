// Czech chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_cz/data/template/account.account-cz.csv (322 accounts)
//   addons/l10n_cz/data/template/account.tax-cz.csv
//     (32 taxes, 148 repartition lines counting the inline first line on each
//     tax row plus the continuation rows, 38 distinct tag names)
//   addons/l10n_cz/data/template/account.tax.group-cz.csv (4 groups)
//   addons/l10n_cz/data/template/account.fiscal.position-cz.csv
//     (4 positions, 4 account mappings)
//   addons/l10n_cz/data/template/account.depreciation.model-cz.csv (6 models)
//   addons/l10n_cz/data/l10n_cz.tax_office.csv (214 tax offices)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Odoo's translated text: the English source plus the Czech translation. */
export interface CzTranslatedText {
  readonly en_US?: string;
  readonly cs_CZ?: string;
}

export interface CzAccountBundleRow {
  readonly xmlid: string;
  readonly name: CzTranslatedText;
  /** Six-digit account code (template `code_digits` is '6'). */
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly description: CzTranslatedText | null;
  readonly taxXmlids: readonly string[];
  /** References an account.depreciation.model row. */
  readonly depreciationModelXmlid: string | null;
}

export interface CzTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CzTranslatedText;
  readonly countryCode: string | null;
}

export interface CzFiscalPositionAccountMapping {
  readonly srcXmlid: string;
  readonly destXmlid: string;
}

export interface CzFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: CzTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
  readonly accountMappings: readonly CzFiscalPositionAccountMapping[];
}

export interface CzRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  /** Exact CSV decimal text, or null when the row omits it (Odoo default 1). */
  readonly factor: string | null;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
}

export interface CzTaxBundleRow {
  readonly xmlid: string;
  readonly name: CzTranslatedText;
  readonly description: CzTranslatedText | null;
  readonly invoiceLabel: CzTranslatedText | null;
  readonly invoiceLegalNotes: string | null;
  readonly taxScope: string | null;
  readonly typeTaxUse: string;
  /** Exact CSV decimal text. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this one replaces (dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CzRepartitionBundleRow[];
}

export interface CzDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export interface CzTaxOfficeBundleRow {
  readonly xmlid: string;
  readonly workplaceCode: number;
  readonly code: number;
  /** English source only: the CSV has no translated column. */
  readonly name: string;
  /** English source only: the CSV has no translated column. */
  readonly region: string;
}

export interface CzBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountMappings: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly depreciationModels: number;
  readonly taxOffices: number;
}

interface CzBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly counts: CzBundleCounts;
  readonly accounts: readonly CzAccountBundleRow[];
  readonly taxGroups: readonly CzTaxGroupBundleRow[];
  readonly fiscalPositions: readonly CzFiscalPositionBundleRow[];
  readonly taxes: readonly CzTaxBundleRow[];
  readonly depreciationModels: readonly CzDepreciationModelBundleRow[];
  readonly taxOffices: readonly CzTaxOfficeBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as CzBundle;

export const CZ_PROVENANCE: Readonly<Record<string, unknown>> = bundle.provenance;
export const CZ_COUNTS: CzBundleCounts = bundle.counts;
export const CZ_ACCOUNTS: readonly CzAccountBundleRow[] = bundle.accounts;
export const CZ_TAX_GROUPS: readonly CzTaxGroupBundleRow[] = bundle.taxGroups;
export const CZ_FISCAL_POSITIONS: readonly CzFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const CZ_TAXES: readonly CzTaxBundleRow[] = bundle.taxes;
export const CZ_DEPRECIATION_MODELS: readonly CzDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const CZ_TAX_OFFICES: readonly CzTaxOfficeBundleRow[] = bundle.taxOffices;
export const CZ_TAG_NAMES: readonly string[] = bundle.tagNames;
