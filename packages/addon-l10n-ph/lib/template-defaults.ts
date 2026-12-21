/**
 * Chart-template defaults of l10n_ph template_ph.py as pure data.
 *
 * Source: l10n_ph/models/template_ph.py:9-58. This module only exposes the
 * mapping a caller applies to res.company, account.journal and account.account
 * rows; the ORM writes and the chart loading itself stay out of scope. Keys are
 * TS names; the doc comments give Odoo's snake_case field name when it differs.
 */
import {
  PH_ACCOUNTS,
  PH_TAX_GROUPS,
  PH_TAXES,
  type PhAccountBundleRow,
  type PhTaxBundleRow,
  type PhTaxGroupBundleRow,
} from './bundle';
import { PhLocalizationError } from './errors';

/** A template default's target model, referenced by its Odoo xmlid. */
export type PhTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type PhTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: PhTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type PhTemplateFieldValues = Readonly<Record<string, PhTemplateDefaultValue>>;

/**
 * The PH template defaults. `company` applies to the loaded company;
 * `accounts` and `journals` are keyed by their account-module template xmlid
 * (Odoo's journal key is the generic `bank` journal).
 */
export interface PhChartTemplateDefaults {
  /** _get_ph_template_data code_digits: account codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_ph_res_company (template_ph.py:15-44). */
  readonly company: PhTemplateFieldValues;
  /** _get_ph_account_account (template_ph.py:51-58), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, PhTemplateFieldValues>>;
  /** _get_ph_account_journal (template_ph.py:45-50), keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, PhTemplateFieldValues>>;
}

const literal = (value: string | boolean): PhTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: PhTemplateRefModel, xmlid: string): PhTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_ph.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped PH bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function phChartTemplateDefaults(
  accounts: readonly PhAccountBundleRow[] = PH_ACCOUNTS,
  taxes: readonly PhTaxBundleRow[] = PH_TAXES,
  taxGroups: readonly PhTaxGroupBundleRow[] = PH_TAX_GROUPS,
): PhChartTemplateDefaults {
  const defaults: PhChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.ph'),
      bankAccountCodePrefix: literal('1020'),
      cashAccountCodePrefix: literal('1010'),
      transferAccountCodePrefix: literal('1002'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_ph_account_103020'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_ph_account_704010'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_ph_account_801010'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_ph_account_102040'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_ph_account_705010'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_ph_account_804010'),
      accountSaleTaxId: ref('account.tax', 'l10n_ph_tax_sale_12'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_ph_tax_purchase_12'),
      incomeAccountId: ref('account.account', 'l10n_ph_account_401010'),
      expenseAccountId: ref('account.account', 'l10n_ph_account_603090'),
      receivableAccountId: ref('account.account', 'l10n_ph_account_103010'),
      payableAccountId: ref('account.account', 'l10n_ph_account_201010'),
      transferAccountId: ref('account.account', 'l10n_ph_account_102050'),
      accountStockValuationId: ref('account.account', 'l10n_ph_account_105010'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_ph_account_705020'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_ph_account_804010'),
      deferredRevenueAccountId: ref('account.account', 'l10n_ph_account_203020'),
      deferredExpenseAccountId: ref('account.account', 'l10n_ph_account_107030'),
    },
    accounts: {
      l10n_ph_account_105010: {
        accountStockExpenseId: ref('account.account', 'l10n_ph_account_500000'),
        accountStockVariationId: ref('account.account', 'l10n_ph_account_502040'),
      },
    },
    journals: {
      bank: { defaultAccountId: ref('account.account', 'l10n_ph_account_102010') },
    },
  };
  assertPhTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertPhTemplateTargets(
  defaults: PhChartTemplateDefaults,
  accounts: readonly PhAccountBundleRow[],
  taxes: readonly PhTaxBundleRow[],
  taxGroups: readonly PhTaxGroupBundleRow[],
): void {
  // The tax groups declare base.ph, so their country xmlids are the evidence
  // for the res.country target.
  const known: Readonly<Record<PhTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) => (row.countryXmlid ? [row.countryXmlid] : [])),
    ),
  };
  const visit = (where: string, fields: PhTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new PhLocalizationError(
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
  for (const [xmlid, fields] of Object.entries(defaults.journals)) {
    visit(`journal.${xmlid}`, fields);
  }
}
