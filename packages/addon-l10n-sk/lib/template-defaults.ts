import {
  SK_ACCOUNTS,
  SK_FISCAL_POSITIONS,
  SK_TAXES,
  SK_TAX_GROUPS,
  type SkAccountBundleRow,
  type SkFiscalPositionBundleRow,
  type SkTaxBundleRow,
  type SkTaxGroupBundleRow,
  type SkTranslatedText,
} from './bundle';
import { SkError } from './errors';

/**
 * Chart-template defaults of l10n_sk template_sk.py as pure data.
 *
 * The loader remains the only writer: this module exposes the mapping a
 * caller applies to res.company (the Company/CompanyAccount sidecars) and to
 * account.account rows. Keys are the Prisma field names of those rows; the
 * Odoo source name is the snake_case form of the same field.
 *
 * Odoo keys _get_sk_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type SkTemplateRefModel =
  | 'account.account'
  | 'account.tax'
  | 'res.country'
  | 'account.fiscal.position';

/** One value of a chart-template default. */
export type SkTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: SkTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: SkTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type SkTemplateFieldValues = Readonly<Record<string, SkTemplateDefaultValue>>;

/** The SK template defaults. */
export interface SkChartTemplateDefaults {
  /** `_get_sk_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_sk_res_company`. */
  readonly company: SkTemplateFieldValues;
  /** `_get_sk_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, SkTemplateFieldValues>>;
}

const literal = (value: string | boolean): SkTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: SkTemplateRefModel, xmlid: string): SkTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_sk.py (117 lines) with its xmlid target. The
 * bundle arguments exist for the fail-closed check: with the shipped SK
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function skChartTemplateDefaults(
  accounts: readonly SkAccountBundleRow[] = SK_ACCOUNTS,
  taxes: readonly SkTaxBundleRow[] = SK_TAXES,
  taxGroups: readonly SkTaxGroupBundleRow[] = SK_TAX_GROUPS,
  fiscalPositions: readonly SkFiscalPositionBundleRow[] = SK_FISCAL_POSITIONS,
): SkChartTemplateDefaults {
  const defaults: SkChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      // _get_sk_res_company, template_sk.py:14-38
      accountFiscalCountryId: ref('res.country', 'base.sk'),
      bankAccountCodePrefix: literal('221'),
      cashAccountCodePrefix: literal('211'),
      transferAccountCodePrefix: literal('261'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'chart_sk_663000'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'chart_sk_563000'),
      accountJournalSuspenseAccountId: ref('account.account', 'chart_sk_261000'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'chart_sk_546000'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'chart_sk_646000'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'chart_sk_668000'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'chart_sk_568000'),
      accountSaleTaxId: ref('account.tax', 'vy_tuz_23'),
      accountPurchaseTaxId: ref('account.tax', 'vs_tuz_23'),
      accountPurchaseReceiptFiscalPositionId: ref(
        'account.fiscal.position',
        'fiscal_position_template_4',
      ),
      expenseAccountId: ref('account.account', 'chart_sk_504000'),
      incomeAccountId: ref('account.account', 'chart_sk_604000'),
      receivableAccountId: ref('account.account', 'chart_sk_311000'),
      payableAccountId: ref('account.account', 'chart_sk_321000'),
      accountStockValuationId: ref('account.account', 'chart_sk_112000'),
    },
    accounts: {
      // _get_sk_account_account, template_sk.py:41-117
      chart_sk_112000: {
        accountStockExpenseId: ref('account.account', 'chart_sk_568000'),
        accountStockVariationId: ref('account.account', 'chart_sk_501000'),
      },
      chart_sk_012000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_072000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_013000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_073000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_014000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_074000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_015000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_075000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_019000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_079000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_021000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_081000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_022000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_082000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_022100: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_082100'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_022200: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_082200'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_022300: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_082300'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_022400: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_082400'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_022500: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_082500'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_022510: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_082510'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_022900: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_082900'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_025000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_085000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_026000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_086000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
      chart_sk_029000: {
        assetDepreciationAccountId: ref('account.account', 'chart_sk_089000'),
        assetExpenseAccountId: ref('account.account', 'chart_sk_551000'),
      },
    },
  };
  assertSkTemplateTargets(defaults, accounts, taxes, taxGroups, fiscalPositions);
  return defaults;
}

function assertSkTemplateTargets(
  defaults: SkChartTemplateDefaults,
  accounts: readonly SkAccountBundleRow[],
  taxes: readonly SkTaxBundleRow[],
  taxGroups: readonly SkTaxGroupBundleRow[],
  fiscalPositions: readonly SkFiscalPositionBundleRow[],
): void {
  // base.sk has no SK bundle row of its own; the tax groups declare the SK
  // country (their country_id is base.sk), so their codes are the evidence.
  const known: Readonly<Record<SkTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
    'account.fiscal.position': new Set(fiscalPositions.map((row) => row.xmlid)),
  };
  const fail = (where: string, value: { model: SkTemplateRefModel; xmlid: string }): never => {
    throw new SkError(
      'unknown_template_default_target',
      `${where} references unknown ${value.model} ${value.xmlid}`,
    );
  };
  const check = (where: string, value: SkTemplateDefaultValue): void => {
    if (value.kind === 'ref' && !known[value.model].has(value.xmlid)) fail(where, value);
  };
  for (const [field, value] of Object.entries(defaults.company)) check(`company.${field}`, value);
  for (const [accountId, values] of Object.entries(defaults.accounts)) {
    if (!known['account.account'].has(accountId)) {
      fail(`accounts.${accountId}`, { model: 'account.account', xmlid: accountId });
    }
    for (const [field, value] of Object.entries(values)) {
      check(`accounts.${accountId}.${field}`, value);
    }
  }
}
