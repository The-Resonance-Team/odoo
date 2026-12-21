// Mongolia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts from addons/l10n_mn's template CSVs, account tags and
// demo company. Data lives in bundle.json (generated deployment data, not
// linted source); this file is its typed surface. Regenerate only by
// re-running the generator against the pinned commit and re-verifying counts.
//
// Xmlids are module-local (Odoo's l10n_mn.<xmlid> without the prefix) except
// references to other modules, which stay full (base.mn, base.state_mn_35).
import rawBundle from './bundle.json';

/** A translatable Odoo value: the en_US source and the mn_MN translation. */
export interface MnTranslatedText {
  readonly en_US?: string;
  readonly mn_MN?: string;
}

export interface MnAccountBundleRow {
  readonly xmlid: string;
  /** The CSV code; code_digits is '8' (template_mn.py:9-13). */
  readonly code: string;
  readonly name: MnTranslatedText;
  readonly accountType: string;
  /** Account/product tag xmlids (not tax tags); not created by this bundle. */
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface MnTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: MnTranslatedText;
  readonly sequence: number;
  readonly countryCode: string | null;
}

export interface MnFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: MnTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
  readonly sequence: number;
}

export interface MnRepartitionBundleRow {
  readonly repartitionType: string;
  /** Tax tag names, split like Odoo's TAX_TAG_DELIMITER '||'. */
  readonly tagNames: readonly string[];
  readonly documentType: string;
  readonly accountXmlid: string | null;
  /** Odoo Float default 100 when the CSV column is empty. */
  readonly factorPercent: string;
}

export interface MnTaxBundleRow {
  readonly xmlid: string;
  readonly name: MnTranslatedText;
  readonly amount: string | null;
  readonly sequence: number;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly description: MnTranslatedText | null;
  readonly invoiceLabel: string | null;
  readonly taxGroupXmlid: string | null;
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxIds: readonly string[];
  readonly repartitionLines: readonly MnRepartitionBundleRow[];
}

export interface MnAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: MnTranslatedText;
  readonly applicability: string;
  readonly countryCode: string | null;
}

export interface MnDemoCompany {
  readonly partner: {
    readonly xmlid: string;
    readonly name: string;
    readonly vat: string;
    readonly street: string;
    readonly city: string;
    readonly countryCode: string | null;
    readonly stateXmlid: string | null;
    readonly zip: string;
    readonly phone: string;
    readonly email: string;
    readonly website: string;
  };
  readonly company: { readonly xmlid: string; readonly name: string };
}

export interface MnBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly repartitionLines: number;
  readonly taxTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly accountTags: number;
}

export interface MnBundleProvenance {
  readonly odooCommit: string;
  readonly source: string;
  readonly files: readonly string[];
}

interface RawBundle {
  provenance: MnBundleProvenance;
  counts: MnBundleCounts;
  accounts: MnAccountBundleRow[];
  taxGroups: MnTaxGroupBundleRow[];
  fiscalPositions: MnFiscalPositionBundleRow[];
  taxes: MnTaxBundleRow[];
  accountTags: MnAccountTagBundleRow[];
  demo: MnDemoCompany;
}

const bundle = rawBundle as unknown as RawBundle;

/** The country of the chart (template_mn.py sets base.mn as fiscal country). */
export const MN_COUNTRY_CODE = 'MN';

export const MN_PROVENANCE: MnBundleProvenance = bundle.provenance;
export const MN_COUNTS: MnBundleCounts = bundle.counts;
export const MN_ACCOUNTS: readonly MnAccountBundleRow[] = bundle.accounts;
export const MN_TAX_GROUPS: readonly MnTaxGroupBundleRow[] = bundle.taxGroups;
export const MN_FISCAL_POSITIONS: readonly MnFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const MN_TAXES: readonly MnTaxBundleRow[] = bundle.taxes;
export const MN_ACCOUNT_TAGS: readonly MnAccountTagBundleRow[] = bundle.accountTags;
export const MN_DEMO_COMPANY: MnDemoCompany = bundle.demo;

function indexBy<T extends { readonly xmlid: string }>(rows: readonly T[]): ReadonlyMap<string, T> {
  return new Map(rows.map((row) => [row.xmlid, row]));
}

export const MN_ACCOUNT_BY_XMLID: ReadonlyMap<string, MnAccountBundleRow> = indexBy(MN_ACCOUNTS);
export const MN_TAX_BY_XMLID: ReadonlyMap<string, MnTaxBundleRow> = indexBy(MN_TAXES);
export const MN_TAX_GROUP_BY_XMLID: ReadonlyMap<string, MnTaxGroupBundleRow> =
  indexBy(MN_TAX_GROUPS);
export const MN_FISCAL_POSITION_BY_XMLID: ReadonlyMap<string, MnFiscalPositionBundleRow> =
  indexBy(MN_FISCAL_POSITIONS);
export const MN_ACCOUNT_TAG_BY_XMLID: ReadonlyMap<string, MnAccountTagBundleRow> =
  indexBy(MN_ACCOUNT_TAGS);

/** Every tax tag name referenced by a tax repartition line, sorted and unique. */
export const MN_TAX_TAG_NAMES: readonly string[] = [
  ...new Set(MN_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
].sort();
