// Bahrain chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_bh/data/template/account.account-bh.csv (166 accounts, 29 of
//     them inactive group rows)
//   addons/l10n_bh/data/template/account.tax.group-bh.csv (4 groups)
//   addons/l10n_bh/data/template/account.tax-bh.csv
//     (13 taxes, 56 repartition lines counting the inline first line on each
//     tax row plus 43 continuation rows; 18 distinct tag names)
//   addons/l10n_bh/data/template/account.fiscal.position-bh.csv (3 positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
//
// Odoo applies defaults the CSV leaves empty: amount_type 'percent', amount
// 0.0, factor_percent 100, price_include False, active True, reconcile False,
// non_trade False and fiscal-position sequence 0. The bundle records the
// applied value, so a consumer never re-implements those defaults.
import rawBundle from './bundle.json';
import { BhDataError } from './errors';

/** Odoo translated text keyed by language code (en_US source, inline ar). */
export interface BhTranslatedText {
  readonly en_US?: string;
  readonly ar?: string;
}

/** One `account.account` row of the Bahrain chart. */
export interface BhAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly active: boolean;
  readonly name: BhTranslatedText;
  /** Six-digit code (code_digits '6'); group rows carry code ranges. */
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean;
  readonly nonTrade: boolean;
}

/** One `account.tax.group` row. */
export interface BhTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: BhTranslatedText;
  /** Applied country of the group (base.bh). */
  readonly countryCode: string;
}

/** One `account.fiscal.position` row. */
export interface BhFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: BhTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** BH for the domestic position, null for the two foreign ones. */
  readonly countryCode: string | null;
  /** base.gulf_cooperation_council for the GCC position, else null. */
  readonly countryGroupXmlid: string | null;
}

/** One repartition line of an `account.tax` row. */
export interface BhRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default 100 when the column is empty. */
  readonly factorPercent: string;
  /** Tag names as written in the CSV (account.account.tag.name). */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One `account.tax` row of the Bahrain chart. */
export interface BhTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BhTranslatedText;
  readonly description: BhTranslatedText | null;
  readonly invoiceLabel: BhTranslatedText | null;
  /** Exact CSV decimal text; Odoo's default 0.0 when the column is empty. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly priceInclude: boolean;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly BhRepartitionBundleRow[];
}

/** The source data census, pinned by the tests. */
export interface BhBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface BhRawBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly accounts: readonly BhAccountBundleRow[];
  readonly taxGroups: readonly BhTaxGroupBundleRow[];
  readonly fiscalPositions: readonly BhFiscalPositionBundleRow[];
  readonly taxes: readonly BhTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as BhRawBundle;

/** Source addon files and pinned commit the data came from. */
export const BH_PROVENANCE = bundle.provenance;

/** The country of the Bahrain chart template (base.bh). */
export const BH_COUNTRY_CODE = 'BH';

/** Every account of the Bahrain chart in CSV order (group rows first). */
export const BH_ACCOUNTS: readonly BhAccountBundleRow[] = bundle.accounts;

/** The four VAT tax groups (10%, 0%, exempt, reverse charge 10%). */
export const BH_TAX_GROUPS: readonly BhTaxGroupBundleRow[] = bundle.taxGroups;

/** The domestic, GCC and non-Bahrain fiscal positions. */
export const BH_FISCAL_POSITIONS: readonly BhFiscalPositionBundleRow[] = bundle.fiscalPositions;

/** The 13 Bahrain taxes in CSV order. */
export const BH_TAXES: readonly BhTaxBundleRow[] = bundle.taxes;

/** Every distinct repartition tag name used by the taxes. */
export const BH_TAG_NAMES: readonly string[] = bundle.tagNames;

/** One account by xmlid; throws when the bundle does not carry it. */
export function bhAccount(xmlid: string): BhAccountBundleRow {
  const row = BH_ACCOUNTS.find((candidate) => candidate.xmlid === xmlid);
  if (!row) {
    throw new BhDataError('unknown_account', `unknown_account: ${xmlid}`);
  }
  return row;
}

/** One tax by xmlid; throws when the bundle does not carry it. */
export function bhTax(xmlid: string): BhTaxBundleRow {
  const row = BH_TAXES.find((candidate) => candidate.xmlid === xmlid);
  if (!row) {
    throw new BhDataError('unknown_tax', `unknown_tax: ${xmlid}`);
  }
  return row;
}

/** The source data census of the Bahrain chart. */
export function bhBundleCounts(): BhBundleCounts {
  const tagNames = new Set(
    BH_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
  );
  return {
    accounts: BH_ACCOUNTS.length,
    taxGroups: BH_TAX_GROUPS.length,
    fiscalPositions: BH_FISCAL_POSITIONS.length,
    taxes: BH_TAXES.length,
    repartitionLines: BH_TAXES.reduce((total, tax) => total + tax.repartitionLines.length, 0),
    tagNames: tagNames.size,
    fiscalPositionLinks: BH_TAXES.reduce(
      (total, tax) => total + tax.fiscalPositionXmlids.length,
      0,
    ),
    originalTaxLinks: BH_TAXES.reduce((total, tax) => total + tax.originalTaxXmlids.length, 0),
  };
}
