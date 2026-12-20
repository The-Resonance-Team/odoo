// Austrian chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_at/data/template/account.account-at.csv (238 accounts, every
//     row with a 4-digit code; 2 tag namespaces referenced: l10n_at account
//     tags and the account module's operating/financing tags)
//   addons/l10n_at/data/template/account.tax-at.csv (61 percent taxes; 258
//     repartition lines; 254 tax tag names; 103 fiscal-position links; 12
//     original-tax links; 2 taxes ship no repartition lines and get Odoo's
//     four default lines at load)
//   addons/l10n_at/data/template/account.tax.group-at.csv (7 groups)
//   addons/l10n_at/data/template/account.fiscal.position-at.csv (4 positions,
//     9 account mappings)
//   addons/l10n_at/data/account_account_tag.xml (81 tags)
//   addons/l10n_at/data/account.account.tag.csv (950 tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translated char: the en_US source and the @de translation when present. */
export interface AtTranslatedText {
  readonly en_US?: string;
  readonly de?: string;
}

export interface AtAccountBundleRow {
  readonly xmlid: string;
  readonly name: AtTranslatedText;
  /** The Austrian chart always sets a code (code_digits '4'). */
  readonly code: string | null;
  /** Null when the CSV leaves it empty; Odoo's boolean default then applies. */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly accountType: string;
  /** Verbatim xmlids: l10n_at tags plus account module tags such as account.account_tag_operating. */
  readonly tagXmlids: readonly string[];
}

export interface AtTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: AtTranslatedText;
  readonly countryCode: string;
}

export interface AtFiscalPositionAccountMapping {
  readonly sourceXmlid: string;
  readonly destXmlid: string;
}

export interface AtFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: AtTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  /** account.europe_vat for the EU positions (account module data). */
  readonly countryGroupXmlid: string | null;
  readonly sequence: number | null;
  readonly accountMappings: readonly AtFiscalPositionAccountMapping[];
}

export interface AtRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Whitespace-normalized tag names (account.account.tag.name), in CSV order. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  /** Odoo's repartition-line default is 100 when the CSV is empty. */
  readonly factorPercent: string;
}

export interface AtTaxBundleRow {
  readonly xmlid: string;
  readonly name: AtTranslatedText;
  readonly description: AtTranslatedText;
  readonly invoiceLabel: AtTranslatedText;
  readonly sequence: number | null;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly active: boolean | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly repartitionLines: readonly AtRepartitionBundleRow[];
  /** True when the CSV has no repartition lines: Odoo adds four default ones. */
  readonly defaultRepartitionLines: boolean;
}

export interface AtTagBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly applicability: string;
  readonly color: number | null;
  /** Null for the five XML tags that declare no country. */
  readonly countryCode: string | null;
}

export interface AtBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountMappings: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly taxesWithoutTemplateLines: number;
  readonly taxTagRefs: number;
  readonly fiscalPositionTaxLinks: number;
  readonly originalTaxLinks: number;
  readonly xmlTags: number;
  readonly csvTags: number;
  readonly tags: number;
  readonly externalAccountTagRefs: number;
}

const bundle = rawBundle as unknown as {
  provenance: Record<string, unknown>;
  counts: AtBundleCounts;
  accounts: readonly AtAccountBundleRow[];
  taxGroups: readonly AtTaxGroupBundleRow[];
  fiscalPositions: readonly AtFiscalPositionBundleRow[];
  taxes: readonly AtTaxBundleRow[];
  tags: readonly AtTagBundleRow[];
};

export const AT_PROVENANCE = bundle.provenance;
export const AT_COUNTS: AtBundleCounts = bundle.counts;
export const AT_ACCOUNTS: readonly AtAccountBundleRow[] = bundle.accounts;
export const AT_TAX_GROUPS: readonly AtTaxGroupBundleRow[] = bundle.taxGroups;
export const AT_FISCAL_POSITIONS: readonly AtFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const AT_TAXES: readonly AtTaxBundleRow[] = bundle.taxes;
export const AT_TAGS: readonly AtTagBundleRow[] = bundle.tags;
