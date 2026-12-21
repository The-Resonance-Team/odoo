import {
  BO_ACCOUNTS,
  BO_TAX_GROUPS,
  BO_TAXES,
  type BoAccountBundleRow,
  type BoTaxBundleRow,
  type BoTaxGroupBundleRow,
} from './bundle';
import { BoTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_bo models/template_bo.py as pure data.
 *
 * This module is the mapping a caller applies to res.company (the
 * Company/CompanyAccount sidecars) and account.account rows; it writes
 * nothing. Keys are the Prisma field names of those rows; the Odoo source name
 * is the snake_case form of the same field.
 *
 * Odoo keys _get_bo_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type BoTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type BoTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: BoTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type BoTemplateFieldValues = Readonly<Record<string, BoTemplateDefaultValue>>;

/**
 * The BO template defaults. `company` applies to the loaded company;
 * `accounts` is keyed by the account-module template xmlid.
 */
export interface BoChartTemplateDefaults {
  /** `_get_bo_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_bo_res_company`, template_bo.py:15-39. */
  readonly company: BoTemplateFieldValues;
  /** `_get_bo_account_account`, template_bo.py:41-48, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, BoTemplateFieldValues>>;
}

const literal = (value: string | boolean): BoTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: BoTemplateRefModel, xmlid: string): BoTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_bo.py:9-48 with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped BO bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function boChartTemplateDefaults(
  accounts: readonly BoAccountBundleRow[] = BO_ACCOUNTS,
  taxes: readonly BoTaxBundleRow[] = BO_TAXES,
  taxGroups: readonly BoTaxGroupBundleRow[] = BO_TAX_GROUPS,
): BoChartTemplateDefaults {
  const defaults: BoChartTemplateDefaults = {
    // _get_bo_template_data, template_bo.py:9-13.
    codeDigits: '6',
    company: {
      // _get_bo_res_company, template_bo.py:19-37.
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.bo'),
      bankAccountCodePrefix: literal('11130'),
      cashAccountCodePrefix: literal('11110'),
      transferAccountCodePrefix: literal('11110'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_bo_11211'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_bo_4303'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_bo_5602'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_bo_5104'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_bo_4102'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_bo_4301'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_bo_5601'),
      accountSaleTaxId: ref('account.tax', 'l10n_bo_iva_13_sale'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_bo_iva_13_purchase'),
      incomeAccountId: ref('account.account', 'l10n_bo_4101'),
      expenseAccountId: ref('account.account', 'l10n_bo_53008'),
      receivableAccountId: ref('account.account', 'l10n_bo_1121'),
      payableAccountId: ref('account.account', 'l10n_bo_2121'),
      accountStockValuationId: ref('account.account', 'l10n_bo_1133'),
    },
    accounts: {
      // _get_bo_account_account, template_bo.py:43-47.
      l10n_bo_1133: {
        accountStockExpenseId: ref('account.account', 'l10n_bo_53008'),
        accountStockVariationId: ref('account.account', 'l10n_bo_5106'),
      },
    },
  };
  assertBoTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertBoTemplateTargets(
  defaults: BoChartTemplateDefaults,
  accounts: readonly BoAccountBundleRow[],
  taxes: readonly BoTaxBundleRow[],
  taxGroups: readonly BoTaxGroupBundleRow[],
): void {
  // base.bo has no BO bundle row of its own; the tax groups declare the BO
  // country (their country_id is base.bo), so their codes are the evidence.
  const known: Readonly<Record<BoTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: BoTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new BoTemplateError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
}
