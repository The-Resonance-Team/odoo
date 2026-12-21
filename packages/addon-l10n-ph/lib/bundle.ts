// Philippines chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from the pinned Odoo 20 sources under
// odoo-old/addons/l10n_ph/data/template/:
//   account.account-ph.csv (166 accounts)
//   account.tax.group-ph.csv (7 tax groups)
//   account.fiscal.position-ph.csv (5 fiscal positions)
//   account.tax-ph.csv (99 taxes: 88 percent leaves + 11 groups; 364
//   repartition lines counting the inline first line on each leaf tax row
//   plus 363 continuation rows)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned sources and re-verifying every count.
import rawBundle from './bundle.json';

/** English text as written in the Odoo CSV; the CSVs carry no translations. */
export type PhText = string;

export interface PhAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: PhText;
  readonly accountType: string;
  /** CSV boolean; null when the cell is empty (field default applies). */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly tagXmlids: readonly string[];
}

export interface PhTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: PhText;
  /** `base.ph` for every PH group; null if a row has no country. */
  readonly countryXmlid: string | null;
}

export interface PhFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: PhText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryXmlid: string | null;
}

export interface PhRepartitionBundleRow {
  /** Exact CSV decimal text (100 or -100 in this bundle). */
  readonly factorPercent: string;
  /** base or tax. */
  readonly repartitionType: string;
  /** invoice or refund. */
  readonly documentType: string;
  readonly accountXmlid: string | null;
  /** Tax tag names, split on Odoo's || delimiter (TAX_TAG_DELIMITER). */
  readonly tagNames: readonly string[];
  /** CSV boolean; null when the cell is empty (computed default applies). */
  readonly useInTaxClosing: boolean | null;
}

export interface PhTaxBundleRow {
  readonly xmlid: string;
  readonly name: PhText;
  readonly sequence: number;
  readonly description: PhText | null;
  readonly invoiceLabel: PhText | null;
  readonly typeTaxUse: string | null;
  readonly taxScope: string | null;
  readonly amountType: string | null;
  /** Exact CSV decimal text; not re-parsed. */
  readonly amount: string | null;
  readonly taxGroupXmlid: string | null;
  readonly isWithholdingTax: boolean | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly active: boolean | null;
  readonly l10nPhAtc: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly PhRepartitionBundleRow[];
}

interface PhRawBundle {
  readonly accounts: readonly PhAccountBundleRow[];
  readonly taxGroups: readonly PhTaxGroupBundleRow[];
  readonly fiscalPositions: readonly PhFiscalPositionBundleRow[];
  readonly taxes: readonly PhTaxBundleRow[];
}

const bundle = rawBundle as unknown as PhRawBundle;

export const PH_ACCOUNTS: readonly PhAccountBundleRow[] = bundle.accounts;
export const PH_TAX_GROUPS: readonly PhTaxGroupBundleRow[] = bundle.taxGroups;
export const PH_FISCAL_POSITIONS: readonly PhFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const PH_TAXES: readonly PhTaxBundleRow[] = bundle.taxes;
