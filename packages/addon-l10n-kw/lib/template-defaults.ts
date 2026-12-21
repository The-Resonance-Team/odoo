import { KW_CODE_DIGITS } from './account-code';
import { KW_ACCOUNTS, type KwAccountBundleRow } from './bundle';
import { KwTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_kw models/template_kw.py (39 lines) as pure
 * data.
 *
 * Odoo keys _get_kw_res_company by self.env.company.id
 * (template_kw.py:14-17); the mapping targets the company being loaded, so the
 * id is the caller's. Keys are the Prisma field names of the CompanyAccount
 * and CompanyMrpAccount sidecars where a column exists; the Odoo source name
 * is the snake_case form of the same field except where the doc comment says
 * otherwise.
 *
 * The _() translations are not ported: only strings present in the addon data
 * are recorded, and the i18n/ar.po file is out of scope.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type KwTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type KwTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'ref'; readonly model: KwTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type KwTemplateFieldValues = Readonly<Record<string, KwTemplateDefaultValue>>;

/** The KW chart template's pure defaults. */
export interface KwChartTemplateDefaults {
  /** The template code of @template('kw') (template_kw.py:8 and :14). */
  readonly code: 'kw';
  /** `_get_kw_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: '6';
  /** `_get_kw_res_company` (template_kw.py:14-39). */
  readonly company: KwTemplateFieldValues;
}

const literal = (value: string): KwTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: KwTemplateRefModel, xmlid: string): KwTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_kw.py with its xmlid target.
 *
 * The accounts argument exists for the fail-closed check: with the shipped KW
 * bundle every account target resolves, and a bundle missing one throws a
 * typed `unknown_template_default_target` instead of returning a dangling
 * default. base.kw is the country the manifest's countries ['kw'] selects
 * (__manifest__.py:3); the bundle carries no country rows to check it against.
 */
export function kwChartTemplateDefaults(
  accounts: readonly KwAccountBundleRow[] = KW_ACCOUNTS,
): KwChartTemplateDefaults {
  const defaults: KwChartTemplateDefaults = {
    code: 'kw',
    // _get_kw_template_data, template_kw.py:8-12
    codeDigits: KW_CODE_DIGITS,
    company: {
      // _get_kw_res_company, template_kw.py:18-37
      accountFiscalCountryId: ref('res.country', 'base.kw'),
      bankAccountCodePrefix: literal('1000'),
      cashAccountCodePrefix: literal('1009'),
      transferAccountCodePrefix: literal('1001'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'kw_account_100202'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'kw_account_400301'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'kw_account_500903'),
      accountJournalSuspenseAccountId: ref('account.account', 'kw_account_100102'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'kw_account_501107'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'kw_account_400304'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'kw_account_400302'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'kw_account_500909'),
      // No column anywhere in the pinned schema for the next two fields.
      deferredExpenseAccountId: ref('account.account', 'kw_account_100416'),
      deferredRevenueAccountId: ref('account.account', 'kw_account_200401'),
      expenseAccountId: ref('account.account', 'kw_account_500101'),
      incomeAccountId: ref('account.account', 'kw_account_400101'),
      receivableAccountId: ref('account.account', 'kw_account_100201'),
      payableAccountId: ref('account.account', 'kw_account_200101'),
      accountStockValuationId: ref('account.account', 'kw_account_100502'),
      // CompanyMrpAccount sidecar (mrp_account), not CompanyAccount.
      stockAccountProductionCostId: ref('account.account', 'kw_account_100505'),
    },
  };
  assertKwTemplateTargets(defaults, accounts);
  return defaults;
}

function assertKwTemplateTargets(
  defaults: KwChartTemplateDefaults,
  accounts: readonly KwAccountBundleRow[],
): void {
  const known: Readonly<Record<KwTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    // The country record is base data, not part of this addon's bundle.
    'res.country': new Set(['base.kw']),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new KwTemplateError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
