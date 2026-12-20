// Chile chart/tax bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts. Data lives in bundle.json (generated deployment data,
// not linted source); this file is its typed surface.
import rawBundle from './bundle.json';

export interface ClTranslatedText {
  readonly [locale: string]: string;
}

export interface ClAccountBundleRow {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: ClTranslatedText;
  readonly description: ClTranslatedText | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly depreciationModelXmlid: string | null;
  readonly tagXmlids: readonly string[];
  readonly taxXmlids: readonly string[];
}

export interface ClTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: ClTranslatedText;
  readonly countryCode: string;
}

export interface ClRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
}

export interface ClTaxBundleRow {
  readonly xmlid: string;
  readonly name: ClTranslatedText;
  readonly description: ClTranslatedText | null;
  readonly invoiceLabel: ClTranslatedText | null;
  /** Exact CSV decimal text; null leaves Odoo's 0.0 amount default. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  /** SII tax code (l10n_cl_sii_code); 14 is VAT. */
  readonly l10nClSiiCode: number | null;
  readonly active: boolean | null;
  readonly sequence: number | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly ClRepartitionBundleRow[];
}

export interface ClFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: ClTranslatedText;
  readonly countryCode: string | null;
  readonly accountMappings: readonly { readonly sourceXmlid: string; readonly destXmlid: string }[];
}

export interface ClDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number | null;
  readonly methodPeriod: number | null;
  readonly methodProgressFactor: string | null;
}

export interface ClDocumentTypeBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly code: string;
  readonly name: ClTranslatedText;
  readonly reportName: ClTranslatedText;
  readonly internalType: string;
  readonly docCodePrefix: string;
  readonly countryCode: string | null;
  readonly l10nClActive: boolean | null;
  readonly active: boolean | null;
}

export interface ClAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: ClTranslatedText;
  readonly applicability: string;
  readonly countryCode: string | null;
}

export interface ClUomSiiCodeRow {
  readonly xmlid: string;
  readonly siiCode: string;
}

export interface ClCountryCustomsRow {
  readonly xmlid: string;
  readonly customsCode: string;
}

export interface ClCurrencyCodeRow {
  readonly xmlid: string;
  readonly currencyCode: string;
  readonly shortName: string;
}

export interface ClBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly fixedTaxes: number;
  readonly repartitionLines: number;
  readonly taxTagNames: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountMappings: number;
  readonly depreciationModels: number;
  readonly documentTypes: number;
  readonly accountTags: number;
  readonly reportColumns: number;
  readonly reportLines: number;
  readonly reportExpressions: number;
  readonly countryCustomsCodes: number;
  readonly currencyCodes: number;
  readonly uomSiiCodes: number;
}

export interface ClProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
  readonly outOfScope: readonly string[];
}

interface ClRawBundle {
  readonly provenance: ClProvenance;
  readonly counts: ClBundleCounts;
  readonly accounts: readonly ClAccountBundleRow[];
  readonly taxGroups: readonly ClTaxGroupBundleRow[];
  readonly taxes: readonly ClTaxBundleRow[];
  readonly fiscalPositions: readonly ClFiscalPositionBundleRow[];
  readonly depreciationModels: readonly ClDepreciationModelBundleRow[];
  readonly documentTypes: readonly ClDocumentTypeBundleRow[];
  readonly accountTags: readonly ClAccountTagBundleRow[];
  readonly uomSiiCodes: readonly ClUomSiiCodeRow[];
  readonly countryCustomsCodes: readonly ClCountryCustomsRow[];
  readonly currencyCodes: readonly ClCurrencyCodeRow[];
}

const bundle = rawBundle as unknown as ClRawBundle;

export const CL_PROVENANCE: ClProvenance = bundle.provenance;
export const CL_COUNTS: ClBundleCounts = bundle.counts;
export const CL_ACCOUNTS: readonly ClAccountBundleRow[] = bundle.accounts;
export const CL_TAX_GROUPS: readonly ClTaxGroupBundleRow[] = bundle.taxGroups;
export const CL_TAXES: readonly ClTaxBundleRow[] = bundle.taxes;
export const CL_FISCAL_POSITIONS: readonly ClFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const CL_DEPRECIATION_MODELS: readonly ClDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const CL_DOCUMENT_TYPES: readonly ClDocumentTypeBundleRow[] = bundle.documentTypes;
export const CL_ACCOUNT_TAGS: readonly ClAccountTagBundleRow[] = bundle.accountTags;
export const CL_UOM_SII_CODES: readonly ClUomSiiCodeRow[] = bundle.uomSiiCodes;
export const CL_COUNTRY_CUSTOMS_CODES: readonly ClCountryCustomsRow[] = bundle.countryCustomsCodes;
export const CL_CURRENCY_CODES: readonly ClCurrencyCodeRow[] = bundle.currencyCodes;
