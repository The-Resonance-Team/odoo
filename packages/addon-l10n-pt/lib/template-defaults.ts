import {
  PT_ACCOUNTS,
  PT_TAX_GROUPS,
  PT_TAXES,
  type PtAccountBundleRow,
  type PtTaxBundleRow,
  type PtTaxGroupBundleRow,
  type PtTranslatedText,
} from './bundle';
import { PtDataError } from './errors';

/**
 * Chart-template defaults of l10n_pt/models/template_pt.py as pure data.
 *
 * The loader remains the only writer: this module exposes the mapping a caller
 * applies to res.company (the Company/CompanyAccount sidecars), account.account
 * and account.journal rows. Keys are the Prisma field names of those rows; the
 * Odoo source name is the snake_case form of the same field except where a doc
 * comment says otherwise.
 *
 * Odoo keys _get_pt_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type PtTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type PtTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: PtTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: PtTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type PtTemplateFieldValues = Readonly<Record<string, PtTemplateDefaultValue>>;

/**
 * The PT template defaults. `company` applies to the loaded company,
 * `accounts` is keyed by account template xmlid, and `journals` is keyed by
 * the generic account-module journal xmlid (Odoo's `_get_account_journal`
 * overrides the existing cash and bank journals, it does not create PT ones).
 */
export interface PtChartTemplateDefaults {
  /**
   * `_get_pt_template_data` returns an empty dict, so no code_digits is set and
   * Odoo's default of 6 applies (account/models/chart_template.py:462,549).
   * Null records that the template sets none.
   */
  readonly codeDigits: null;
  /** `_get_pt_res_company` (template_pt.py:14-36). */
  readonly company: PtTemplateFieldValues;
  /** `_get_pt_account_account` (template_pt.py:48-55), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, PtTemplateFieldValues>>;
  /** `_get_account_journal`'s PT branch (template_pt.py:38-46), keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, PtTemplateFieldValues>>;
}

const literal = (value: string | boolean): PtTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: PtTemplateRefModel, xmlid: string): PtTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_pt.py (55 lines) with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped PT bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function ptChartTemplateDefaults(
  accounts: readonly PtAccountBundleRow[] = PT_ACCOUNTS,
  taxes: readonly PtTaxBundleRow[] = PT_TAXES,
  taxGroups: readonly PtTaxGroupBundleRow[] = PT_TAX_GROUPS,
): PtChartTemplateDefaults {
  const defaults: PtChartTemplateDefaults = {
    codeDigits: null,
    company: {
      accountFiscalCountryId: ref('res.country', 'base.pt'),
      bankAccountCodePrefix: literal('12'),
      cashAccountCodePrefix: literal('11'),
      transferAccountCodePrefix: literal('1431'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'chart_2117'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'chart_7861'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'chart_6863'),
      taxCalculationRoundingMethod: literal('round_globally'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'chart_682'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'chart_728'),
      accountSaleTaxId: ref('account.tax', 'iva_pt_sale_normal'),
      accountPurchaseTaxId: ref('account.tax', 'iva_pt_purchase_normal'),
      incomeAccountId: ref('account.account', 'chart_711'),
      expenseAccountId: ref('account.account', 'chart_311'),
      receivableAccountId: ref('account.account', 'chart_2111'),
      payableAccountId: ref('account.account', 'chart_2211'),
      accountStockValuationId: ref('account.account', 'chart_331'),
    },
    accounts: {
      chart_331: {
        accountStockExpenseId: ref('account.account', 'chart_612'),
        accountStockVariationId: ref('account.account', 'chart_6228'),
      },
    },
    journals: {
      cash: { defaultAccountId: ref('account.account', 'chart_11') },
      bank: { defaultAccountId: ref('account.account', 'chart_12') },
    },
  };
  assertPtTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertPtTemplateTargets(
  defaults: PtChartTemplateDefaults,
  accounts: readonly PtAccountBundleRow[],
  taxes: readonly PtTaxBundleRow[],
  taxGroups: readonly PtTaxGroupBundleRow[],
): void {
  // A tax group without a country xmlid inherits the company country at load
  // time, so only the explicit base.pt of the PT groups is known evidence here.
  const known: Readonly<Record<PtTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) => (row.countryXmlid ? [row.countryXmlid] : [])),
    ),
  };
  const visit = (where: string, fields: PtTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new PtDataError(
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
