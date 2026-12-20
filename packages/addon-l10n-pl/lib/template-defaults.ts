import {
  PL_ACCOUNTS,
  PL_TAX_GROUPS,
  type PlAccountBundleRow,
  type PlTaxGroupBundleRow,
  type PlTranslatedText,
} from './bundle';
import { PlTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_pl template_pl.py as pure data.
 *
 * This module only exposes the mapping a caller applies to the company
 * sidecar (CompanyAccount), account.account and journal rows. Keys are the
 * Prisma field names of those rows; the Odoo source name is the snake_case
 * form of the same field.
 *
 * Odoo keys _get_pl_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type PlTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type PlTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: PlTranslatedText }
  | { readonly kind: 'ref'; readonly model: PlTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type PlTemplateFieldValues = Readonly<Record<string, PlTemplateDefaultValue>>;

export interface PlChartTemplateDefaults {
  /** `_get_pl_template_data` `code_digits`: account codes are padded to 8. */
  readonly codeDigits: string;
  /** `_get_pl_res_company`, applied to the loaded company. */
  readonly company: PlTemplateFieldValues;
  /** `_get_pl_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, PlTemplateFieldValues>>;
}

const literal = (value: string | boolean): PlTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: PlTemplateRefModel, xmlid: string): PlTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_pl.py (39 lines) with its xmlid target. The
 * bundle arguments exist for the fail-closed check: with the shipped PL bundle
 * every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function plChartTemplateDefaults(
  accounts: readonly PlAccountBundleRow[] = PL_ACCOUNTS,
  taxGroups: readonly PlTaxGroupBundleRow[] = PL_TAX_GROUPS,
): PlChartTemplateDefaults {
  const defaults: PlChartTemplateDefaults = {
    codeDigits: '8',
    company: {
      // template_pl.py:16-37
      accountFiscalCountryId: ref('res.country', 'base.pl'),
      bankAccountCodePrefix: literal('11.000.00'),
      cashAccountCodePrefix: literal('12.000.00'),
      transferAccountCodePrefix: literal('11.090.00'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'chart20000200'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'chart75000600'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'chart75010400'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'chart75010900'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'chart75000900'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'chart75000700'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'chart75010500'),
      expenseAccountId: ref('account.account', 'chart70010100'),
      incomeAccountId: ref('account.account', 'chart73000100'),
      receivableAccountId: ref('account.account', 'chart20000100'),
      payableAccountId: ref('account.account', 'chart21000100'),
      accountStockValuationId: ref('account.account', 'chart33000400'),
    },
    accounts: {
      // template_pl.py:39-44
      chart33000400: {
        accountStockExpenseId: ref('account.account', 'chart73010100'),
        accountStockVariationId: ref('account.account', 'chart74010100'),
      },
    },
  };
  assertPlTemplateTargets(defaults, accounts, taxGroups);
  return defaults;
}

function assertPlTemplateTargets(
  defaults: PlChartTemplateDefaults,
  accounts: readonly PlAccountBundleRow[],
  taxGroups: readonly PlTaxGroupBundleRow[],
): void {
  // base.pl has no PL bundle row of its own; the tax groups declare the PL
  // country (their countryRef is base.pl), so their refs are the evidence.
  const known: Readonly<Record<PlTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => row.countryRef)),
  };
  const visit = (where: string, fields: PlTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new PlTemplateError(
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
