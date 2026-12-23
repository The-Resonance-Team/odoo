// Chile chart/tax deployment data (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20 @67611077d3ee) by
// generate/bundle.ts:
//   addons/l10n_cl/data/template/account.account-cl.csv (211 accounts)
//   addons/l10n_cl/data/template/account.tax-cl.csv (27 taxes, 108 repartition
//     lines counting the inline first line on each tax row and its
//     continuation rows)
//   addons/l10n_cl/data/template/account.tax.group-cl.csv (5 groups)
//   addons/l10n_cl/data/template/account.fiscal.position-cl.csv (13 positions,
//     12 account mappings)
//   addons/l10n_cl/data/template/account.depreciation.model-cl.csv (4 models)
//   addons/l10n_cl/data/l10n_cl_chart_data.xml and account_tax_tags_data.xml
//     (53 account tags)
// Data lives in chart-bundle.json (generated deployment data, not linted
// source); this file is its typed surface.
import rawBundle from './chart-bundle.json';
import type { ClTranslatedText } from './i18n';

export interface ClAccountBundleRow {
  readonly xmlid: string;
  /** The template CSV code; code_digits is '6'. */
  readonly code: string | null;
  readonly name: ClTranslatedText | null;
  readonly accountType: string;
  /** Null when the CSV leaves the column empty (Odoo default false). */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** Account tags; not created by this package (data only). */
  readonly tagXmlids: readonly string[];
  readonly description: ClTranslatedText | null;
  readonly depreciationModelXmlid: string | null;
  readonly taxXmlids: readonly string[];
}

export interface ClTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: ClTranslatedText | null;
  readonly countryCode: string | null;
}

export interface ClRepartitionBundleRow {
  readonly repartitionType: string | null;
  readonly documentType: string | null;
  /** Tag NAMES (the CSV references account.account.tag by name). */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  /** Null when the CSV leaves the column empty (Odoo default 100). */
  readonly factorPercent: number | null;
}

export interface ClTaxBundleRow {
  readonly xmlid: string;
  readonly name: ClTranslatedText | null;
  readonly description: ClTranslatedText | null;
  readonly invoiceLabel: ClTranslatedText | null;
  /** The raw CSV decimal string; null means the Odoo default 0. */
  readonly amount: string | null;
  readonly amountType: string | null;
  readonly typeTaxUse: string | null;
  /** `l10n_cl_sii_code`: the SII tax code the move logic matches (14 is VAT). */
  readonly siiCode: number | null;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean | null;
  readonly sequence: number | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly ClRepartitionBundleRow[];
}

export interface ClFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: ClTranslatedText | null;
  readonly countryCode: string | null;
  readonly accountMappings: readonly { readonly src: string; readonly dest: string }[];
}

export interface ClDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number | null;
  readonly methodPeriod: number | null;
  readonly methodProgressFactor: string | null;
}

export interface ClTagBundleRow {
  readonly xmlid: string;
  readonly name: ClTranslatedText | null;
  readonly applicability: string | null;
  readonly countryCode: string | null;
}

export interface ClChartBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountMappings: number;
  readonly depreciationModels: number;
  readonly tags: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: ClChartBundleCounts;
  accounts: readonly ClAccountBundleRow[];
  taxGroups: readonly ClTaxGroupBundleRow[];
  taxes: readonly ClTaxBundleRow[];
  fiscalPositions: readonly ClFiscalPositionBundleRow[];
  depreciationModels: readonly ClDepreciationModelBundleRow[];
  tags: readonly ClTagBundleRow[];
};

export const CL_CHART_PROVENANCE = bundle.provenance;
export const CL_CHART_COUNTS: ClChartBundleCounts = bundle.counts;
export const CL_ACCOUNTS: readonly ClAccountBundleRow[] = bundle.accounts;
export const CL_TAX_GROUPS: readonly ClTaxGroupBundleRow[] = bundle.taxGroups;
export const CL_TAXES: readonly ClTaxBundleRow[] = bundle.taxes;
export const CL_FISCAL_POSITIONS: readonly ClFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const CL_DEPRECIATION_MODELS: readonly ClDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const CL_TAGS: readonly ClTagBundleRow[] = bundle.tags;

const byXmlid = <T extends { readonly xmlid: string }>(
  rows: readonly T[],
): ReadonlyMap<string, T> => new Map(rows.map((row) => [row.xmlid, row]));

export const CL_ACCOUNT_BY_XMLID: ReadonlyMap<string, ClAccountBundleRow> = byXmlid(CL_ACCOUNTS);
export const CL_TAX_BY_XMLID: ReadonlyMap<string, ClTaxBundleRow> = byXmlid(CL_TAXES);
export const CL_TAX_GROUP_BY_XMLID: ReadonlyMap<string, ClTaxGroupBundleRow> =
  byXmlid(CL_TAX_GROUPS);
export const CL_FISCAL_POSITION_BY_XMLID: ReadonlyMap<string, ClFiscalPositionBundleRow> =
  byXmlid(CL_FISCAL_POSITIONS);
export const CL_TAG_BY_XMLID: ReadonlyMap<string, ClTagBundleRow> = byXmlid(CL_TAGS);

/**
 * Every account-tag name the Chile data mentions: the declared tags plus the
 * tag names of the tax repartition lines (Odoo creates those tags by name
 * when it loads the tax CSV).
 */
export const CL_TAG_NAMES: ReadonlySet<string> = new Set([
  ...CL_TAGS.flatMap((tag) => (tag.name?.en_US ? [tag.name.en_US] : [])),
  ...CL_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
]);

/** The tax group Odoo resolves by xmlid ref, e.g. `tax_group_ila` (account_move.py:278-279). */
export function clTaxGroupId(xmlid: string): string | undefined {
  return CL_TAX_GROUP_BY_XMLID.get(xmlid)?.xmlid;
}

/** Taxonomy of a tax by its SII code; code 14 is VAT (account_move.py:176, :229, :235). */
export function taxesWithSiiCode(siiCode: number): readonly ClTaxBundleRow[] {
  return CL_TAXES.filter((tax) => tax.siiCode === siiCode);
}
