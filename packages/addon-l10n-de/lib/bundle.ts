// German chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_de/data/template/account.account-de_skr03.csv (1304 accounts)
//   addons/l10n_de/data/template/account.account-de_skr04.csv (1222 accounts)
//   addons/l10n_de/data/template/account.tax-de_skr03.csv (49 taxes, 242
//     repartition lines counting the inline first line plus continuation rows)
//   addons/l10n_de/data/template/account.tax-de_skr04.csv (49 taxes, 242 lines)
//   addons/l10n_de/data/template/account.tax.group-*.csv (6 groups per template)
//   addons/l10n_de/data/template/account.fiscal.position-*.csv (6 positions
//     per template, 24 account source/destination mappings)
//   addons/l10n_de/data/template/account.depreciation.model-*.csv (16 models)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export type DeTemplateCode = 'de_skr03' | 'de_skr04';

export const DE_TEMPLATE_CODES: readonly DeTemplateCode[] = ['de_skr03', 'de_skr04'];

export interface DeTranslatedText {
  readonly en_US?: string;
  readonly de_DE?: string;
}

export interface DeAccountBundleRow {
  readonly xmlid: string;
  /** Padded to code_digits '4' by the Odoo loader; carried verbatim here. */
  readonly code: string | null;
  readonly name: DeTranslatedText;
  /** Account/product tag xmlids from account.account.tag_ids. */
  readonly tagXmlids: readonly string[];
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly taxXmlids: readonly string[];
}

export interface DeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: DeTranslatedText;
  readonly countryCode: string;
}

export interface DeFiscalPositionAccountMapping {
  readonly sourceXmlid: string;
  readonly destXmlid: string;
}

export interface DeFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: DeTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
  readonly accountMappings: readonly DeFiscalPositionAccountMapping[];
}

export interface DeRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  /** Tax tag names, not xmlids: Odoo resolves them by name and country. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface DeTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: DeTranslatedText;
  readonly description: DeTranslatedText | null;
  readonly invoiceLabel: DeTranslatedText | null;
  readonly amountType: string;
  readonly amount: string | null;
  readonly typeTaxUse: string;
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  /** l10n_de_datev_code: at most 4 characters (datev.py:5-8). */
  readonly datevCode: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly DeRepartitionBundleRow[];
}

export interface DeDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export interface DeBundleCounts {
  readonly accounts: number;
  readonly accountTagLinks: number;
  readonly accountTaxLinks: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountMappings: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly repartitionTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly datevCodes: number;
  readonly depreciationModels: number;
}

export interface DeTemplateBundle {
  readonly templateCode: DeTemplateCode;
  readonly counts: DeBundleCounts;
  readonly accounts: readonly DeAccountBundleRow[];
  readonly taxGroups: readonly DeTaxGroupBundleRow[];
  readonly fiscalPositions: readonly DeFiscalPositionBundleRow[];
  readonly taxes: readonly DeTaxBundleRow[];
  readonly depreciationModels: readonly DeDepreciationModelBundleRow[];
}

interface DeBundleFile {
  readonly provenance: Record<string, unknown>;
  readonly templates: Record<DeTemplateCode, DeTemplateBundle>;
}

const bundle = rawBundle as unknown as DeBundleFile;

export const DE_PROVENANCE = bundle.provenance;
export const DE_BUNDLES = bundle.templates;

export function deTemplateBundle(templateCode: DeTemplateCode): DeTemplateBundle {
  return bundle.templates[templateCode];
}
