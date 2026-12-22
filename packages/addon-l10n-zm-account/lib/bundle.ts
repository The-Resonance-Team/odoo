// Zambia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_zm_account/data/template/account.tax-zm.csv
//     (19 percent taxes: 9 sale + 10 purchase; 76 repartition lines counting the
//     inline first line on each tax row plus continuation rows; no children)
//   addons/l10n_zm_account/data/template/account.tax.group-zm.csv (3 groups)
//   addons/l10n_zm_account/data/template/account.fiscal.position-zm.csv (2 positions)
//   addons/l10n_zm_account/data/template/account.account-zm.csv (129 accounts,
//     including the parent-only group rows)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
//
// A null boolean means the CSV does not set the field, so Odoo's model default
// applies: account.account active=true / reconcile=false / non_trade=false
// (account_account.py), account.tax active=true / tax_exigibility='on_invoice'
// (account_tax.py:109, :150), account.fiscal.position active=true /
// vat_required=false / auto_apply=false (account_fiscal_position.py).
import rawBundle from './bundle.json';

export interface ZmTranslatedText {
  readonly en_US?: string;
}

export interface ZmAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly active: boolean | null;
  readonly name: ZmTranslatedText;
  /** Raw CSV code; zmAccountCode applies the 7-digit code_digits padding. */
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface ZmTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: ZmTranslatedText;
  /** ISO code of the country_id ref, e.g. 'ZM'. */
  readonly countryCode: string | null;
}

export interface ZmFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: ZmTranslatedText;
  readonly autoApply: boolean | null;
  readonly vatRequired: boolean | null;
  readonly active: boolean | null;
  readonly countryCode: string | null;
}

export interface ZmRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface ZmTaxBundleRow {
  readonly xmlid: string;
  readonly name: ZmTranslatedText;
  readonly description: ZmTranslatedText | null;
  readonly invoiceLabel: ZmTranslatedText | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly active: boolean | null;
  readonly taxGroupXmlid: string | null;
  readonly taxExigibility: string | null;
  readonly cashBasisTransitionAccountXmlid: string | null;
  readonly priceIncludeOverride: string | null;
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly ZmRepartitionBundleRow[];
}

export interface ZmBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: ZmBundleCounts;
  accounts: readonly ZmAccountBundleRow[];
  taxGroups: readonly ZmTaxGroupBundleRow[];
  fiscalPositions: readonly ZmFiscalPositionBundleRow[];
  taxes: readonly ZmTaxBundleRow[];
  tagNames: readonly string[];
};

export const ZM_PROVENANCE = bundle.provenance;
export const ZM_COUNTS = bundle.counts;
export const ZM_ACCOUNTS: readonly ZmAccountBundleRow[] = bundle.accounts;
export const ZM_TAX_GROUPS: readonly ZmTaxGroupBundleRow[] = bundle.taxGroups;
export const ZM_FISCAL_POSITIONS: readonly ZmFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const ZM_TAXES: readonly ZmTaxBundleRow[] = bundle.taxes;
/** Distinct tax-tag names referenced by the tax repartition lines. */
export const ZM_TAG_NAMES: readonly string[] = bundle.tagNames;
