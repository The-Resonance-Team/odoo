// Poland chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_pl/data/template/account.account-pl.csv (239 rows, 238 distinct
//     xmlids: chart01000200 is listed twice and the later row wins, matching
//     Odoo's CSV loader, which updates the existing xmlid in place)
//   addons/l10n_pl/data/template/account.tax.group-pl.csv (4 tax groups)
//   addons/l10n_pl/data/template/account.tax-pl.csv (29 taxes and 128
//     repartition lines: one on each tax's first row plus 99 continuation rows)
//   addons/l10n_pl/data/template/account.fiscal.position-pl.csv (4 positions)
//   addons/l10n_pl/data/account.account.tag.csv (9 tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translated Odoo Char/Text value. Odoo's Polish language code is pl_PL. */
export interface PlTranslatedText {
  readonly en_US?: string;
  readonly pl_PL?: string;
}

export interface PlAccountBundleRow {
  readonly xmlid: string;
  readonly name: PlTranslatedText;
  readonly code: string;
  readonly accountType: string;
  /**
   * Raw tag_ids tokens of the account CSV. They are explicit xmlids
   * (account.account_tag_operating, l10n_pl.K_5), unlike the tax CSV tokens.
   */
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface PlTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: PlTranslatedText;
  readonly countryRef: string;
}

export interface PlRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /**
   * Tag names, not xmlids: the chart loader resolves them by name through
   * _get_tag_mapper (account/models/chart_template.py:1286-1350), so "Gold"
   * matches the tag whose name is Gold and K_19 matches a tag created from a
   * tax report expression.
   */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  readonly factorPercent: string | null;
}

export interface PlTaxBundleRow {
  readonly xmlid: string;
  readonly name: PlTranslatedText;
  readonly description: PlTranslatedText | null;
  readonly invoiceLabel: PlTranslatedText | null;
  /** Exact CSV decimal text; null when the CSV leaves it empty (Odoo default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly sequence: string | null;
  readonly taxGroupXmlid: string | null;
  readonly taxScope: string | null;
  readonly active: boolean | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly repartitionLines: readonly PlRepartitionBundleRow[];
}

export interface PlTagBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly applicability: string;
  readonly countryRef: string;
}

export interface PlFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: string;
  readonly name: PlTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryRef: string | null;
  readonly countryGroupRef: string | null;
}

interface PlRawBundle {
  readonly accounts: readonly PlAccountBundleRow[];
  readonly taxGroups: readonly PlTaxGroupBundleRow[];
  readonly taxes: readonly PlTaxBundleRow[];
  readonly tags: readonly PlTagBundleRow[];
  readonly taxTagNames: readonly string[];
  readonly fiscalPositions: readonly PlFiscalPositionBundleRow[];
}

const bundle = rawBundle as unknown as PlRawBundle;

export const PL_ACCOUNTS: readonly PlAccountBundleRow[] = bundle.accounts;
export const PL_TAX_GROUPS: readonly PlTaxGroupBundleRow[] = bundle.taxGroups;
export const PL_TAXES: readonly PlTaxBundleRow[] = bundle.taxes;
export const PL_TAGS: readonly PlTagBundleRow[] = bundle.tags;
/** Every tag name referenced by a tax repartition line, sorted and distinct. */
export const PL_TAX_TAG_NAMES: readonly string[] = bundle.taxTagNames;
export const PL_FISCAL_POSITIONS: readonly PlFiscalPositionBundleRow[] = bundle.fiscalPositions;

export function plAccountByXmlid(xmlid: string): PlAccountBundleRow | undefined {
  return PL_ACCOUNTS.find((account) => account.xmlid === xmlid);
}

export function plTaxByXmlid(xmlid: string): PlTaxBundleRow | undefined {
  return PL_TAXES.find((tax) => tax.xmlid === xmlid);
}
