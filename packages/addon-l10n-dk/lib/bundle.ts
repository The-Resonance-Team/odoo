// Denmark chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_dk/data/template/account.account-dk.csv
//   addons/l10n_dk/data/template/account.tax-dk.csv
//   addons/l10n_dk/data/template/account.tax.group-dk.csv
//   addons/l10n_dk/data/template/account.fiscal.position-dk.csv
//   addons/l10n_dk/data/account.account.tag.csv
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface DkTranslatedText {
  readonly en_US?: string;
  readonly da_DK?: string;
}

export interface DkAccountTagBundleRow {
  readonly xmlid: string;
  /** Odoo account.account.tag.name: the report code, e.g. '1010'. */
  readonly name: string;
  /** Odoo applicability: 'accounts' for every DK chart tag. */
  readonly applicability: string;
  readonly countryCode: string | null;
}

export interface DkAccountBundleRow {
  readonly xmlid: string;
  readonly name: DkTranslatedText;
  /** account.account.code, six digits (code_digits '6'). */
  readonly code: string;
  readonly accountType: string;
  /** Account tags by xmlid (not tax tags). */
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
}

export interface DkTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: DkTranslatedText;
  readonly countryCode: string;
}

export interface DkFiscalPositionAccountMapping {
  readonly srcXmlid: string;
  readonly destXmlid: string;
}

export interface DkFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: DkTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
  /** account_ids/account_src_id -> account_dest_id continuation rows. */
  readonly accountMappings: readonly DkFiscalPositionAccountMapping[];
}

export interface DkRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface DkTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: DkTranslatedText;
  readonly description: DkTranslatedText | null;
  readonly invoiceLabel: DkTranslatedText | null;
  readonly invoiceLegalNotes: DkTranslatedText | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly active: boolean;
  /** The DK tax CSV sets no tax_group_id; Odoo assigns its default group. */
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly childrenTaxXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly DkRepartitionBundleRow[];
}

export interface DkBundleCounts {
  readonly accountRows: number;
  readonly accountTags: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountLinks: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly childTaxLinks: number;
}

const bundle = rawBundle as unknown as {
  provenance: Record<string, unknown>;
  counts: DkBundleCounts;
  accountTags: readonly DkAccountTagBundleRow[];
  accounts: readonly DkAccountBundleRow[];
  taxGroups: readonly DkTaxGroupBundleRow[];
  fiscalPositions: readonly DkFiscalPositionBundleRow[];
  taxes: readonly DkTaxBundleRow[];
  tagNames: readonly string[];
};

export const DK_PROVENANCE = bundle.provenance;
export const DK_COUNTS = bundle.counts;
export const DK_ACCOUNT_TAGS: readonly DkAccountTagBundleRow[] = bundle.accountTags;
export const DK_ACCOUNTS: readonly DkAccountBundleRow[] = bundle.accounts;
export const DK_TAX_GROUPS: readonly DkTaxGroupBundleRow[] = bundle.taxGroups;
export const DK_FISCAL_POSITIONS: readonly DkFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const DK_TAXES: readonly DkTaxBundleRow[] = bundle.taxes;
/** Distinct tax tag names carried by the tax repartition lines. */
export const DK_TAX_TAG_NAMES: readonly string[] = bundle.tagNames;
