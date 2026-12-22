import {
  US_ACCOUNTS,
  US_DEPRECIATION_MODELS,
  US_TAXES,
  US_TAX_GROUPS,
  type UsAccountBundleRow,
  type UsDepreciationModelBundleRow,
  type UsTaxBundleRow,
  type UsTaxGroupBundleRow,
} from './bundle';
import { US_STATE_DEFAULT_TAXES, usDefaultTaxes } from './state-taxes';

/**
 * Chart-template defaults of l10n_us_account template_us.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company (the Company/CompanyAccount sidecars) and
 * account.account rows. Keys are the Prisma field names of those rows; the
 * Odoo source name is the snake_case form of the same field.
 *
 * Odoo keys _get_us_res_company by self.env.company.id
 * (template_us.py:73-74); the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type UsTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type UsTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: UsTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type UsTemplateFieldValues = Readonly<Record<string, UsTemplateDefaultValue>>;

/** The US template defaults. `company` applies to the loaded company. */
export interface UsChartTemplateDefaults {
  /** _get_us_template_data code_digits (template_us.py:9-13): no padding. */
  readonly codeDigits: string;
  /**
   * _get_us_res_company (template_us.py:15-96). Odoo's `False` prefix values
   * are recorded as boolean false; a loader maps them to unset char fields.
   */
  readonly company: UsTemplateFieldValues;
  /** _get_us_account_account (template_us.py:106-140), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, UsTemplateFieldValues>>;
}

/** Raised when a default points at a row the shipped bundle does not contain. */
export class UsTemplateDefaultError extends Error {
  readonly code = 'unknown_template_default_target';

  constructor(message: string) {
    super(message);
    this.name = 'UsTemplateDefaultError';
  }
}

/**
 * The transfer account name override of _get_accounts_data_values
 * (template_us.py:98-104): 'Funds in Transit' when the company fiscal country
 * is the US, otherwise null (keep the generic name).
 */
export function usTransferAccountName(fiscalCountryCode: string | null | undefined): string | null {
  return fiscalCountryCode === 'US' ? 'Funds in Transit' : null;
}

/** The bundle rows used to fail closed on a dangling template reference. */
export interface UsTemplateValidationData {
  readonly accounts: readonly UsAccountBundleRow[];
  readonly taxes: readonly UsTaxBundleRow[];
  readonly taxGroups: readonly UsTaxGroupBundleRow[];
  readonly depreciationModels: readonly UsDepreciationModelBundleRow[];
}

const literal = (value: string | boolean): UsTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: UsTemplateRefModel, xmlid: string): UsTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_us.py (140 lines) with its xmlid target. The
 * bundle arguments exist for the fail-closed check: with the shipped US bundle
 * every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function usChartTemplateDefaults(
  stateCode: string | null = null,
  data: UsTemplateValidationData = {
    accounts: US_ACCOUNTS,
    taxes: US_TAXES,
    taxGroups: US_TAX_GROUPS,
    depreciationModels: US_DEPRECIATION_MODELS,
  },
): UsChartTemplateDefaults {
  const defaultTaxes = usDefaultTaxes(stateCode);
  const defaults: UsChartTemplateDefaults = {
    codeDigits: '0',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.us'),
      accountDefaultPosReceivableAccountId: ref(
        'account.account',
        'account_account_us_pos_receivable',
      ),
      bankAccountCodePrefix: literal(false),
      cashAccountCodePrefix: literal(false),
      transferAccountCodePrefix: literal(false),
      incomeCurrencyExchangeAccountId: ref(
        'account.account',
        'account_account_us_income_currency_exchange',
      ),
      expenseCurrencyExchangeAccountId: ref(
        'account.account',
        'account_account_us_expense_currency_exchange',
      ),
      defaultCashDifferenceIncomeAccountId: ref(
        'account.account',
        'account_account_us_cash_diff_income',
      ),
      defaultCashDifferenceExpenseAccountId: ref(
        'account.account',
        'account_account_us_cash_diff_expense',
      ),
      accountJournalEarlyPayDiscountLossAccountId: ref(
        'account.account',
        'account_account_us_cash_discount_loss',
      ),
      accountJournalEarlyPayDiscountGainAccountId: ref(
        'account.account',
        'account_account_us_cash_discount_gain',
      ),
      expenseAccountId: ref('account.account', 'account_account_us_cost_of_goods_sold'),
      incomeAccountId: ref('account.account', 'account_account_us_income'),
      receivableAccountId: ref('account.account', 'account_account_us_receivable'),
      payableAccountId: ref('account.account', 'account_account_us_payable'),
      accountSaleTaxId: ref('account.tax', defaultTaxes.sale),
      accountPurchaseTaxId: ref('account.tax', defaultTaxes.purchase),
      accountStockValuationId: ref('account.account', 'account_account_us_inventory_valuation'),
      accountProductionWipAccountId: ref('account.account', 'account_account_us_wip'),
    },
    accounts: {
      account_account_us_inventory_valuation: {
        accountStockVariationId: ref('account.account', 'account_account_us_inventory_variation'),
      },
      account_account_us_technology: {
        assetDepreciationAccountId: ref(
          'account.account',
          'account_account_us_depreciation_technology',
        ),
        assetExpenseAccountId: ref('account.account', 'account_account_us_expense_technology'),
      },
      account_account_us_buildings: {
        assetDepreciationAccountId: ref(
          'account.account',
          'account_account_us_depreciation_buildings',
        ),
        assetExpenseAccountId: ref('account.account', 'account_account_us_expense_buildings'),
      },
      account_account_us_improvements: {
        assetDepreciationAccountId: ref(
          'account.account',
          'account_account_us_depreciation_improvements',
        ),
        assetExpenseAccountId: ref('account.account', 'account_account_us_expense_improvements'),
      },
      account_account_us_machines: {
        assetDepreciationAccountId: ref(
          'account.account',
          'account_account_us_depreciation_machines',
        ),
        assetExpenseAccountId: ref('account.account', 'account_account_us_expense_machines'),
      },
      account_account_us_other_property: {
        assetDepreciationAccountId: ref(
          'account.account',
          'account_account_us_depreciation_other_property',
        ),
        assetExpenseAccountId: ref('account.account', 'account_account_us_expense_other_property'),
      },
      account_account_us_furniture: {
        assetDepreciationAccountId: ref(
          'account.account',
          'account_account_us_depreciation_furniture',
        ),
        assetExpenseAccountId: ref('account.account', 'account_account_us_expense_furniture'),
      },
      account_account_us_vehicles: {
        assetDepreciationAccountId: ref(
          'account.account',
          'account_account_us_depreciation_vehicles',
        ),
        assetExpenseAccountId: ref('account.account', 'account_account_us_expense_vehicles'),
      },
    },
  };
  assertUsTemplateTargets(defaults, data);
  return defaults;
}

function assertUsTemplateTargets(
  defaults: UsChartTemplateDefaults,
  data: UsTemplateValidationData,
): void {
  // base.us has no US bundle row of its own; the tax groups declare the US
  // country (their country_id is base.us), so their codes are the evidence.
  const known: Readonly<Record<UsTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(data.accounts.map((row) => row.xmlid)),
    'account.tax': new Set(data.taxes.map((row) => row.xmlid)),
    'res.country': new Set(data.taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: UsTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new UsTemplateDefaultError(
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
  for (const [state, taxes] of Object.entries(US_STATE_DEFAULT_TAXES)) {
    for (const xmlid of [taxes.sale, taxes.purchase]) {
      if (!known['account.tax'].has(xmlid)) {
        throw new UsTemplateDefaultError(
          `unknown_template_default_target: state.${state} -> account.tax ${xmlid}`,
        );
      }
    }
  }
  const knownDepreciation = new Set(data.depreciationModels.map((row) => row.xmlid));
  for (const account of data.accounts) {
    if (account.depreciationModelXmlid && !knownDepreciation.has(account.depreciationModelXmlid)) {
      throw new UsTemplateDefaultError(
        `unknown_template_default_target: account.${account.xmlid}.depreciationModelId -> ${account.depreciationModelXmlid}`,
      );
    }
  }
}
