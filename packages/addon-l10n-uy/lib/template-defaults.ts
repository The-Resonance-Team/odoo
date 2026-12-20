import {
  UY_ACCOUNTS,
  UY_TAXES,
  type UyAccountBundleRow,
  type UyTaxBundleRow,
  type UyTranslatedText,
} from './bundle';
import { UyError } from './errors';

/**
 * Chart-template defaults of l10n_uy template_uy.py as pure data.
 *
 * Only the mapping is ported, never the loader: a caller applies these values
 * to the CompanyAccount / CompanyStockAccount sidecars, account.account and
 * account.journal rows. Keys are the Prisma field names; the Odoo source name
 * is the snake_case form except where a doc comment says otherwise.
 *
 * Odoo keys _get_uy_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type UyTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type UyTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: UyTranslatedText }
  | { readonly kind: 'ref'; readonly model: UyTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type UyTemplateFieldValues = Readonly<Record<string, UyTemplateDefaultValue>>;

/**
 * The UY template defaults. `company` applies to the loaded company;
 * `accounts` and `journals` are keyed by the template xmlid of the target row
 * (Odoo's journal keys `sale`/`purchase` are the generic journals).
 */
export interface UyChartTemplateDefaults {
  /**
   * `_get_uy_res_company`. `deferredExpenseAccountId`,
   * `deferredRevenueAccountId` and `downpaymentAccountId` have no column in
   * the pinned schema; `accountProductionWipAccountId` and
   * `accountProductionWipOverheadAccountId` live on CompanyStockAccount,
   * not CompanyAccount.
   */
  readonly company: UyTemplateFieldValues;
  /** `_get_uy_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, UyTemplateFieldValues>>;
  /** `_get_uy_account_journal`, keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, UyTemplateFieldValues>>;
}

const literal = (value: string | boolean): UyTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: UyTranslatedText): UyTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: UyTemplateRefModel, xmlid: string): UyTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_uy.py (73 lines) with its xmlid target. The
 * bundle arguments exist for the fail-closed check: with the shipped UY
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function uyChartTemplateDefaults(
  accounts: readonly UyAccountBundleRow[] = UY_ACCOUNTS,
  taxes: readonly UyTaxBundleRow[] = UY_TAXES,
): UyChartTemplateDefaults {
  const defaults: UyChartTemplateDefaults = {
    company: {
      // _get_uy_res_company, template_uy.py:20-46
      accountFiscalCountryId: ref('res.country', 'base.uy'),
      bankAccountCodePrefix: literal('1111'),
      cashAccountCodePrefix: literal('1112'),
      transferAccountCodePrefix: literal('11120'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'uy_code_11307'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'uy_code_4302'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'uy_code_5302'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'uy_code_5303'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'uy_code_4303'),
      accountDiscountExpenseAllocationId: ref('account.account', 'uy_code_5303'),
      accountDiscountIncomeAllocationId: ref('account.account', 'uy_code_4303'),
      accountSaleTaxId: ref('account.tax', 'vat1'),
      accountPurchaseTaxId: ref('account.tax', 'vat4'),
      deferredExpenseAccountId: ref('account.account', 'uy_code_11407'),
      deferredRevenueAccountId: ref('account.account', 'uy_code_21321'),
      incomeAccountId: ref('account.account', 'uy_code_4102'),
      expenseAccountId: ref('account.account', 'uy_code_5401'),
      receivableAccountId: ref('account.account', 'uy_code_11300'),
      payableAccountId: ref('account.account', 'uy_code_21100'),
      downpaymentAccountId: ref('account.account', 'uy_code_21301'),
      accountStockValuationId: ref('account.account', 'uy_code_11701'),
      accountProductionWipAccountId: ref('account.account', 'uy_code_11703'),
      accountProductionWipOverheadAccountId: ref('account.account', 'uy_code_11731'),
    },
    accounts: {
      // _get_uy_account_account, template_uy.py:59-70
      uy_code_11701: { accountStockVariationId: ref('account.account', 'uy_code_5401') },
      uy_code_12401: {
        assetDepreciationAccountId: ref('account.account', 'uy_code_12420'),
        assetExpenseAccountId: ref('account.account', 'uy_code_5500'),
      },
      uy_code_12402: {
        assetDepreciationAccountId: ref('account.account', 'uy_code_12421'),
        assetExpenseAccountId: ref('account.account', 'uy_code_5500'),
      },
      uy_code_12403: {
        assetDepreciationAccountId: ref('account.account', 'uy_code_12422'),
        assetExpenseAccountId: ref('account.account', 'uy_code_5500'),
      },
      uy_code_12404: {
        assetDepreciationAccountId: ref('account.account', 'uy_code_12423'),
        assetExpenseAccountId: ref('account.account', 'uy_code_5500'),
      },
      uy_code_12405: {
        assetDepreciationAccountId: ref('account.account', 'uy_code_12422'),
        assetExpenseAccountId: ref('account.account', 'uy_code_5500'),
      },
      uy_code_12407: {
        assetDepreciationAccountId: ref('account.account', 'uy_code_12421'),
        assetExpenseAccountId: ref('account.account', 'uy_code_5500'),
      },
      uy_code_12408: {
        assetDepreciationAccountId: ref('account.account', 'uy_code_12520'),
        assetExpenseAccountId: ref('account.account', 'uy_code_5500'),
      },
      uy_code_12409: {
        assetDepreciationAccountId: ref('account.account', 'uy_code_12423'),
        assetExpenseAccountId: ref('account.account', 'uy_code_5500'),
      },
    },
    journals: {
      // _get_uy_account_journal, template_uy.py:49-57
      sale: {
        name: text({ en_US: 'Sales' }),
        code: literal('0001'),
        refundSequence: literal(false),
      },
      purchase: {
        name: text({ en_US: 'Purchases' }),
        code: literal('0002'),
        refundSequence: literal(false),
        defaultAccountId: ref('account.account', 'uy_code_5401'),
      },
    },
  };
  assertUyTemplateTargets(defaults, accounts, taxes);
  return defaults;
}

function assertUyTemplateTargets(
  defaults: UyChartTemplateDefaults,
  accounts: readonly UyAccountBundleRow[],
  taxes: readonly UyTaxBundleRow[],
): void {
  // base.uy has no UY bundle row; the country reference is a res.country
  // xmlid of the Odoo base module, evidenced by the tax groups' base.uy.
  const known: Readonly<Record<UyTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(['base.uy']),
  };
  const visit = (where: string, fields: UyTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new UyError(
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
