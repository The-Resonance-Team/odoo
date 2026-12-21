// Peru chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20 @ 67611077d3ee) by
// generate/bundle.ts:
//   addons/l10n_pe/data/template/account.account-pe.csv (1260 accounts)
//   addons/l10n_pe/data/template/account.asset-pe.csv (8 asset models)
//   addons/l10n_pe/data/template/account.tax.group-pe.csv (15 groups)
//   addons/l10n_pe/data/template/account.tax-pe.csv (18 taxes: 17 percent
//     leaves + 1 group tax; 68 repartition lines counting the inline first
//     line of each leaf row plus continuation rows)
//   addons/l10n_pe/data/template/account.fiscal.position-pe.csv (2 positions)
//   addons/l10n_pe/data/l10n_latam_document_type_data.xml (60 document types)
// The city/district reference CSVs, views, security and i18n are not parsed.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only with the pinned checkout and
// re-verify every count.
import rawBundle from './bundle.json';

/** Odoo translated field: en_US source plus the locale columns present in the data. */
export interface PeTranslatedText {
  readonly en_US?: string;
  /** CSV translation column `@es` (account/tax templates). */
  readonly es?: string;
  /** XML translation column `@es_419` (document types). */
  readonly es_419?: string;
}

export interface PeAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: PeTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean;
  readonly description: PeTranslatedText | null;
  readonly taxXmlids: readonly string[];
  readonly assetModelXmlids: readonly string[];
}

export interface PeAssetModelBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly accountAssetXmlid: string;
  readonly accountDepreciationXmlid: string;
  readonly accountDepreciationExpenseXmlid: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
}

export interface PeDocumentTypeBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly code: string;
  readonly name: PeTranslatedText;
  readonly reportName: PeTranslatedText;
  readonly countryXmlid: string | null;
  readonly docCodePrefix: string;
  /** Null for the receipt types the XML sets with `eval="False"`. */
  readonly internalType: string | null;
}

export interface PeFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: PeTranslatedText;
  readonly autoApply: boolean;
  /** Null for the exportation position (no country). */
  readonly countryXmlid: string | null;
  readonly sequence: number;
}

export interface PeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: PeTranslatedText;
  readonly sequence: number;
  readonly countryXmlid: string;
}

export interface PeRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string | null;
  readonly accountXmlid: string | null;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
}

export interface PeTaxBundleRow {
  readonly xmlid: string;
  readonly name: PeTranslatedText;
  readonly description: PeTranslatedText | null;
  readonly invoiceLabel: PeTranslatedText | null;
  readonly ediTaxCode: string | null;
  readonly ediUneceCategory: string | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly typeTaxUse: string;
  readonly sequence: number;
  readonly includeBaseAmount: boolean;
  readonly taxGroupXmlid: string | null;
  readonly amountType: string;
  readonly childrenTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this one replaces (`original_tax_ids`; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly PeRepartitionBundleRow[];
}

export interface PeBundleCounts {
  readonly accounts: number;
  readonly assetModels: number;
  readonly documentTypes: number;
  readonly fiscalPositions: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly taxRepartitionLines: number;
}

export interface PeBundleProvenance {
  readonly odooVersion: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface RawBundle {
  readonly provenance: PeBundleProvenance;
  readonly counts: PeBundleCounts;
  readonly accounts: readonly PeAccountBundleRow[];
  readonly assetModels: readonly PeAssetModelBundleRow[];
  readonly documentTypes: readonly PeDocumentTypeBundleRow[];
  readonly fiscalPositions: readonly PeFiscalPositionBundleRow[];
  readonly taxGroups: readonly PeTaxGroupBundleRow[];
  readonly taxes: readonly PeTaxBundleRow[];
}

const bundle = rawBundle as RawBundle;

export const PE_PROVENANCE: PeBundleProvenance = bundle.provenance;
export const PE_COUNTS: PeBundleCounts = bundle.counts;
export const PE_ACCOUNTS: readonly PeAccountBundleRow[] = bundle.accounts;
export const PE_ASSET_MODELS: readonly PeAssetModelBundleRow[] = bundle.assetModels;
export const PE_DOCUMENT_TYPES: readonly PeDocumentTypeBundleRow[] = bundle.documentTypes;
export const PE_FISCAL_POSITIONS: readonly PeFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const PE_TAX_GROUPS: readonly PeTaxGroupBundleRow[] = bundle.taxGroups;
export const PE_TAXES: readonly PeTaxBundleRow[] = bundle.taxes;

/** Odoo xmlid of a bundle row (`l10n_pe.<xmlid>`). */
export function peOdooXmlid(xmlid: string): string {
  return `l10n_pe.${xmlid}`;
}
