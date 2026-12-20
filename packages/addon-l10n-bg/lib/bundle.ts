// Bulgarian chart and tax deployment bundle, typed surface.
//
// Provenance: generated once from odoo-old (Odoo 20) by generate/bundle.ts and
// committed as lib/bundle.json (generated deployment data, not linted source).
// The generator reads only the pinned l10n_bg template files:
//   addons/l10n_bg/data/template/account.account-bg.csv          (332 accounts)
//   addons/l10n_bg/data/template/account.tax.group-bg.csv        (3 tax groups)
//   addons/l10n_bg/data/template/account.tax-bg.csv              (25 taxes, 112 repartition lines)
//   addons/l10n_bg/data/template/account.fiscal.position-bg.csv  (4 fiscal positions)
// Ids are the raw chart-template ids of the CSV (taxes and accounts already
// carry the l10n_bg_ prefix, tax groups and fiscal positions do not; Odoo's
// chart loader resolves them in the l10n_bg module namespace).
import rawBundle from './bundle.json';

/** A translated Char/Text field: en_US is the source, bg_BG the CSV's @bg column. */
export interface BgTranslatedText {
  readonly en_US?: string;
  readonly bg_BG?: string;
}

export interface BgAccountBundleRow {
  readonly xmlid: string;
  readonly name: BgTranslatedText;
  readonly code: string;
  readonly accountType: string;
  /** CSV value; null means Odoo's default (false). */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface BgTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: BgTranslatedText;
  readonly countryCode: string;
}

export interface BgRepartitionBundleRow {
  /** Odoo default 100 when the CSV row leaves it empty. */
  readonly factorPercent: number;
  readonly repartitionType: string;
  readonly documentType: string;
  /** Tag names, split on Odoo's TAX_TAG_DELIMITER ('||') and whitespace-normalized. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface BgTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: BgTranslatedText;
  readonly description: BgTranslatedText | null;
  readonly invoiceLabel: BgTranslatedText | null;
  /** Exact CSV decimal text. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** CSV value; null means Odoo's default (true). */
  readonly active: boolean | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly repartitionLines: readonly BgRepartitionBundleRow[];
}

export interface BgFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: BgTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
}

interface BgRawBundle {
  readonly accounts: readonly BgAccountBundleRow[];
  readonly taxGroups: readonly BgTaxGroupBundleRow[];
  readonly taxes: readonly BgTaxBundleRow[];
  readonly fiscalPositions: readonly BgFiscalPositionBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as BgRawBundle;

export const BG_ACCOUNTS: readonly BgAccountBundleRow[] = bundle.accounts;
export const BG_TAX_GROUPS: readonly BgTaxGroupBundleRow[] = bundle.taxGroups;
export const BG_TAXES: readonly BgTaxBundleRow[] = bundle.taxes;
export const BG_FISCAL_POSITIONS: readonly BgFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const BG_TAG_NAMES: readonly string[] = bundle.tagNames;
