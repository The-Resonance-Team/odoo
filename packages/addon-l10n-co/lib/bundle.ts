// Colombia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_co/data/template/account.account-co.csv (801 accounts)
//   addons/l10n_co/data/template/account.tax-co.csv
//     (71 taxes: 65 percent leaves + 6 groups; 262 repartition lines)
//   addons/l10n_co/data/template/account.tax.group-co.csv (45 tax groups)
//   addons/l10n_co/data/template/account.depreciation.model-co.csv (5 models)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate with generate/bundle.ts against
// the pinned commit and re-verify every count.
import rawBundle from './bundle.json';
import type { CoTranslatedText } from './types';

export interface CoAccountBundleRow {
  readonly xmlid: string;
  readonly name: CoTranslatedText;
  readonly description: CoTranslatedText | null;
  /** Full PUC code; code_digits is '0' so the code is not padded. */
  readonly code: string;
  readonly accountType: string;
  /** null when the CSV omits the cell: Odoo's account.account default is False. */
  readonly reconcile: boolean | null;
  readonly active: boolean;
  readonly parentXmlid: string | null;
  readonly taxXmlids: readonly string[];
  readonly depreciationModelXmlid: string | null;
}

export interface CoTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CoTranslatedText;
  readonly countryCode: string;
}

export interface CoRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; null means Odoo's default 100. */
  readonly factorPercent: string | null;
  readonly accountXmlid: string | null;
}

export interface CoTaxBundleRow {
  readonly xmlid: string;
  readonly name: CoTranslatedText;
  readonly description: CoTranslatedText | null;
  readonly invoiceLabel: CoTranslatedText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly sequence: string | null;
  readonly active: boolean;
  readonly priceIncludeOverride: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CoRepartitionBundleRow[];
}

export interface CoDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: string;
  readonly methodPeriod: string;
  readonly methodProgressFactor: string | null;
}

interface CoRawBundle {
  readonly accounts: readonly CoAccountBundleRow[];
  readonly taxGroups: readonly CoTaxGroupBundleRow[];
  readonly taxes: readonly CoTaxBundleRow[];
  readonly depreciationModels: readonly CoDepreciationModelBundleRow[];
}

const bundle = rawBundle as unknown as CoRawBundle;

export const CO_ACCOUNTS: readonly CoAccountBundleRow[] = bundle.accounts;
export const CO_TAX_GROUPS: readonly CoTaxGroupBundleRow[] = bundle.taxGroups;
export const CO_TAXES: readonly CoTaxBundleRow[] = bundle.taxes;
export const CO_DEPRECIATION_MODELS: readonly CoDepreciationModelBundleRow[] =
  bundle.depreciationModels;
