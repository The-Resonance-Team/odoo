// Chart-template defaults of l10n_ca models/template_ca.py as pure data.
//
// The ORM loader is out of scope: this module only exposes the mappings a
// caller applies to res.company (with its account sidecars), account.account
// and account.journal rows. Keys are the Prisma field names of those rows; the
// Odoo source name is the snake_case form of the same field.
import {
  CA_ACCOUNTS,
  CA_FISCAL_POSITIONS,
  CA_TAX_GROUPS,
  CA_TAXES,
  type CaAccountBundleRow,
  type CaFiscalPositionBundleRow,
  type CaTaxBundleRow,
  type CaTaxGroupBundleRow,
  type CaTranslatedText,
} from './bundle';
import { caProvince } from './provinces';

/** A template default's target model, referenced by its Odoo xmlid. */
export type CaTemplateRefModel =
  | 'account.account'
  | 'account.tax'
  | 'account.fiscal.position'
  | 'res.country';

/** One value of a chart-template default. */
export type CaTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: CaTranslatedText }
  | { readonly kind: 'ref'; readonly model: CaTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type CaTemplateFieldValues = Readonly<Record<string, CaTemplateDefaultValue>>;

/**
 * The CA template defaults for one company.
 *
 * `company` applies to the loaded company; `accounts` and `journals` are keyed
 * by their account-module template xmlid. Odoo keys _get_ca_res_company by
 * self.env.company.id, so the company id is the caller's.
 */
export interface CaChartTemplateDefaults {
  /** `_get_ca_template_data` `code_digits`: the CA CSVs define no account codes. */
  readonly codeDigits: string;
  /** State code the company defaults were resolved for, or null (GST fallback). */
  readonly stateCode: string | null;
  /** `_get_ca_res_company`. */
  readonly company: CaTemplateFieldValues;
  /** `_get_ca_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, CaTemplateFieldValues>>;
  /** `_get_ca_account_journal`, keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, CaTemplateFieldValues>>;
}

/** Sale/purchase default tax xmlids for one province. */
export interface CaDefaultTaxes {
  readonly saleXmlid: string;
  readonly purchaseXmlid: string;
}

/**
 * The default sale and purchase tax per province, transcribed from
 * models/template_ca.py:18-28. Provinces absent here (AB, NT, NU, YT) fall
 * back to 5% GST.
 */
export const CA_PROVINCE_DEFAULT_TAXES: Readonly<Record<string, CaDefaultTaxes>> = {
  BC: { saleXmlid: 'gstpst_sale_tax_12_bc', purchaseXmlid: 'gstpst_purchase_tax_12_bc' },
  MB: { saleXmlid: 'gstpst_sale_tax_12_mb', purchaseXmlid: 'gstpst_purchase_tax_12_mb' },
  QC: { saleXmlid: 'gstqst_sale_tax_14975', purchaseXmlid: 'gstqst_purchase_tax_14975' },
  SK: { saleXmlid: 'gstpst_sale_tax_11', purchaseXmlid: 'gstpst_purchase_tax_11' },
  ON: { saleXmlid: 'hst_sale_tax_13', purchaseXmlid: 'hst_purchase_tax_13' },
  NB: { saleXmlid: 'hst_sale_tax_15', purchaseXmlid: 'hst_purchase_tax_15' },
  NL: { saleXmlid: 'hst_sale_tax_15', purchaseXmlid: 'hst_purchase_tax_15' },
  NS: { saleXmlid: 'hst_sale_tax_14', purchaseXmlid: 'hst_purchase_tax_14' },
  PE: { saleXmlid: 'hst_sale_tax_15', purchaseXmlid: 'hst_purchase_tax_15' },
};

/** The GST fallback of models/template_ca.py:28. */
export const CA_FEDERAL_DEFAULT_TAXES: CaDefaultTaxes = {
  saleXmlid: 'gst_sale_tax_5',
  purchaseXmlid: 'gst_purchase_tax_5',
};

/** Province code, case-insensitive; an unknown or empty state gets the GST pair. */
export function caDefaultTaxesForState(stateCode: string | null | undefined): CaDefaultTaxes {
  if (!stateCode) return CA_FEDERAL_DEFAULT_TAXES;
  return CA_PROVINCE_DEFAULT_TAXES[stateCode.toUpperCase()] ?? CA_FEDERAL_DEFAULT_TAXES;
}

const literal = (value: string | boolean): CaTemplateDefaultValue => ({ kind: 'literal', value });
const ref = (model: CaTemplateRefModel, xmlid: string): CaTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of models/template_ca.py:9-87 for one state. The bundle
 * arguments exist for the fail-closed check: with the shipped CA bundle every
 * target resolves, and a bundle missing one throws instead of returning a
 * dangling default.
 */
export function caChartTemplateDefaults(
  stateCode: string | null = null,
  accounts: readonly CaAccountBundleRow[] = CA_ACCOUNTS,
  taxes: readonly CaTaxBundleRow[] = CA_TAXES,
  fiscalPositions: readonly CaFiscalPositionBundleRow[] = CA_FISCAL_POSITIONS,
  taxGroups: readonly CaTaxGroupBundleRow[] = CA_TAX_GROUPS,
): CaChartTemplateDefaults {
  const code = stateCode ? stateCode.toUpperCase() : null;
  const defaultsTaxes = caDefaultTaxesForState(code);
  const defaults: CaChartTemplateDefaults = {
    codeDigits: '0',
    stateCode: code,
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.ca'),
      accountDefaultPosReceivableAccountId: ref(
        'account.account',
        'l10n_ca_accounts_receivable_pos',
      ),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_ca_foreign_exchange_gain'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_ca_foreign_exchange_loss'),
      accountJournalEarlyPayDiscountLossAccountId: ref(
        'account.account',
        'l10n_ca_cash_discount_loss',
      ),
      accountJournalEarlyPayDiscountGainAccountId: ref(
        'account.account',
        'l10n_ca_cash_discount_gain',
      ),
      accountSaleTaxId: ref('account.tax', defaultsTaxes.saleXmlid),
      accountPurchaseTaxId: ref('account.tax', defaultsTaxes.purchaseXmlid),
      incomeAccountId: ref('account.account', 'l10n_ca_sales_revenue'),
      expenseAccountId: ref('account.account', 'l10n_ca_cost_of_goods_sold'),
      receivableAccountId: ref('account.account', 'l10n_ca_accounts_receivable'),
      payableAccountId: ref('account.account', 'l10n_ca_accounts_payable'),
      accountStockValuationId: ref('account.account', 'l10n_ca_inventory_valuation'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_ca_cash_difference_gain'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_ca_cash_difference_loss'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_ca_bank_suspense_account'),
      transferAccountId: ref('account.account', 'l10n_ca_funds_in_transfers'),
      deferredExpenseAccountId: ref('account.account', 'l10n_ca_prepaid_expenses'),
      deferredRevenueAccountId: ref('account.account', 'l10n_ca_deferred_revenue'),
      accountProductionWipAccountId: ref('account.account', 'l10n_ca_work_in_progress'),
      downpaymentAccountId: ref('account.account', 'l10n_ca_customer_deposits'),
    },
    accounts: {
      l10n_ca_inventory_valuation: {
        accountStockVariationId: ref('account.account', 'l10n_ca_inventory_variation'),
      },
    },
    journals: {
      bank: { defaultAccountId: ref('account.account', 'l10n_ca_bank') },
    },
  };
  assertCaTemplateTargets(defaults, accounts, taxes, fiscalPositions, taxGroups);
  return defaults;
}

/**
 * `_get_ca_account_fiscal_position` (models/template_ca.py:73-80): the domestic
 * fiscal position of the company's state is sequenced first so that
 * res.company.domestic_fiscal_position_id picks it. A missing or non-Canadian
 * state yields no mapping, exactly like the Odoo method.
 */
export function caFiscalPositionSequenceForState(
  stateCode: string | null | undefined,
  fiscalPositions: readonly CaFiscalPositionBundleRow[] = CA_FISCAL_POSITIONS,
): Readonly<Record<string, { readonly sequence: number }>> {
  const province = caProvince(stateCode);
  if (!province) return {};
  const xmlid = province.fiscalPositionXmlid;
  if (!fiscalPositions.some((row) => row.xmlid === xmlid)) {
    throw new Error(`unknown_template_default_target: account.fiscal.position ${xmlid}`);
  }
  return { [xmlid]: { sequence: 1 } };
}

/**
 * `_get_accounts_data_values` (models/template_ca.py:81-87): the cash
 * difference expense account description is localized only for a Canadian
 * fiscal country. The Odoo string is returned untranslated.
 */
export function caCashDifferenceExpenseDescription(countryCode: string | null): string | null {
  if (countryCode !== 'CA') return null;
  return 'Losses resulting from discrepancies in cash balances or reconciliations';
}

function assertCaTemplateTargets(
  defaults: CaChartTemplateDefaults,
  accounts: readonly CaAccountBundleRow[],
  taxes: readonly CaTaxBundleRow[],
  fiscalPositions: readonly CaFiscalPositionBundleRow[],
  taxGroups: readonly CaTaxGroupBundleRow[],
): void {
  const known: Readonly<Record<CaTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'account.fiscal.position': new Set(fiscalPositions.map((row) => row.xmlid)),
    // base.ca has no CA bundle row of its own; the tax groups declare the CA
    // country (their country_id is base.ca), so their codes are the evidence.
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: CaTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new Error(
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts))
    visit(`account.${xmlid}`, fields);
  for (const [xmlid, fields] of Object.entries(defaults.journals))
    visit(`journal.${xmlid}`, fields);
  for (const code of Object.keys(CA_PROVINCE_DEFAULT_TAXES)) {
    const pair = caDefaultTaxesForState(code);
    for (const xmlid of [pair.saleXmlid, pair.purchaseXmlid]) {
      if (!known['account.tax'].has(xmlid)) {
        throw new Error(
          `unknown_template_default_target: province.${code} -> account.tax ${xmlid}`,
        );
      }
    }
  }
  for (const xmlid of [
    CA_FEDERAL_DEFAULT_TAXES.saleXmlid,
    CA_FEDERAL_DEFAULT_TAXES.purchaseXmlid,
  ]) {
    if (!known['account.tax'].has(xmlid)) {
      throw new Error(`unknown_template_default_target: federal -> account.tax ${xmlid}`);
    }
  }
}
