import { MU_ACCOUNTS, type MuAccountBundleRow } from './accounts';
import { MuDataError } from './errors';
import { MU_TAX_GROUPS, type MuTaxGroupBundleRow } from './tax-groups';
import { MU_TAXES, type MuTaxBundleRow } from './taxes';

/**
 * Chart-template defaults of l10n_mu_account models/template_mu.py as pure
 * data (template_mu.py:9-47, template code 'mu', manifest
 * auto_install ['account']).
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to the loaded company, its account.account rows and their
 * stock valuation fields. Keys are the Prisma field names of those rows; the
 * Odoo source name is the snake_case form of the same field.
 *
 * _get_mu_res_company keys the mapping by self.env.company.id
 * (template_mu.py:17); the target is the company being loaded, so the id is
 * the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type MuTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type MuTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'ref'; readonly model: MuTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type MuTemplateFieldValues = Readonly<Record<string, MuTemplateDefaultValue>>;

export interface MuChartTemplateDefaults {
  /** _get_mu_template_data code_digits: account codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_mu_res_company fields of the loaded company. */
  readonly company: MuTemplateFieldValues;
  /** _get_mu_account_account, keyed by the account xmlid it defaults. */
  readonly accounts: Readonly<Record<string, MuTemplateFieldValues>>;
}

const literal = (value: string): MuTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: MuTemplateRefModel, xmlid: string): MuTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_mu.py:9-47 with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped MU bundle every
 * target resolves, and a bundle missing one throws MuDataError code
 * 'unknown_template_default_target' instead of returning a dangling default.
 */
export function muChartTemplateDefaults(
  accounts: readonly MuAccountBundleRow[] = MU_ACCOUNTS,
  taxes: readonly MuTaxBundleRow[] = MU_TAXES,
  taxGroups: readonly MuTaxGroupBundleRow[] = MU_TAX_GROUPS,
): MuChartTemplateDefaults {
  const defaults: MuChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      // _get_mu_res_company, template_mu.py:20-37
      accountFiscalCountryId: ref('res.country', 'base.mu'),
      bankAccountCodePrefix: literal('230'),
      cashAccountCodePrefix: literal('231'),
      transferAccountCodePrefix: literal('232'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'mu_pos_receivable'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'mu_income_currency_exchange'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'mu_expense_currency_exchange'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'mu_cash_discount_gain'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'mu_cash_discount_loss'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'mu_cash_diff_income'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'mu_cash_diff_expense'),
      accountSaleTaxId: ref('account.tax', 'mu_tax_sale_15'),
      accountPurchaseTaxId: ref('account.tax', 'mu_tax_purchase_15'),
      expenseAccountId: ref('account.account', 'mu_expense'),
      incomeAccountId: ref('account.account', 'mu_income'),
      receivableAccountId: ref('account.account', 'mu_receivable'),
      payableAccountId: ref('account.account', 'mu_payable'),
      accountStockValuationId: ref('account.account', 'mu_stock_valuation'),
    },
    accounts: {
      // _get_mu_account_account, template_mu.py:40-46
      mu_stock_valuation: {
        accountStockExpenseId: ref('account.account', 'mu_raw_materials'),
        accountStockVariationId: ref('account.account', 'mu_change_stock'),
      },
    },
  };
  assertMuTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertMuTemplateTargets(
  defaults: MuChartTemplateDefaults,
  accounts: readonly MuAccountBundleRow[],
  taxes: readonly MuTaxBundleRow[],
  taxGroups: readonly MuTaxGroupBundleRow[],
): void {
  // base.mu has no MU bundle row of its own; the tax groups declare the MU
  // country (their country_id is base.mu), so their codes are the evidence.
  const known: Readonly<Record<MuTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: MuTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new MuDataError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    if (!known['account.account'].has(xmlid)) {
      throw new MuDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: account.${xmlid} -> account.account ${xmlid}`,
      );
    }
    visit(`account.${xmlid}`, fields);
  }
  visit('company', defaults.company);
}
