import {
  KH_ACCOUNTS,
  KH_TAX_GROUPS,
  KH_TAXES,
  type KhAccountBundleRow,
  type KhTaxBundleRow,
  type KhTaxGroupBundleRow,
  type KhTranslatedText,
} from './bundle';
import { KhTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_kh template_kh.py as pure data.
 *
 * The mapping is what a caller applies to res.company, account.account and
 * account.journal rows; nothing here writes. Keys are the Prisma field names
 * of those rows; the Odoo source name is the snake_case form of the same field
 * except where the doc comment says otherwise.
 *
 * Odoo keys _get_kh_res_company by self.env.company.id
 * (template_kh.py:18); the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type KhTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type KhTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: KhTranslatedText }
  | { readonly kind: 'ref'; readonly model: KhTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type KhTemplateFieldValues = Readonly<Record<string, KhTemplateDefaultValue>>;

/**
 * The KH template defaults. `company` applies to the loaded company;
 * `journals` is keyed by Odoo's generic `bank` and `cash` journal keys.
 */
export interface KhChartTemplateDefaults {
  /** `_get_kh_template_data` `code_digits`: account codes are padded to 5. */
  readonly codeDigits: string;
  /** `_get_kh_res_company` (template_kh.py:15-42). */
  readonly company: KhTemplateFieldValues;
  /** `_get_kh_account_journal` (template_kh.py:44-53). */
  readonly journals: Readonly<Record<string, KhTemplateFieldValues>>;
}

const literal = (value: string | boolean): KhTemplateDefaultValue => ({ kind: 'literal', value });

const text = (value: KhTranslatedText): KhTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: KhTemplateRefModel, xmlid: string): KhTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_kh.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped KH bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function khChartTemplateDefaults(
  accounts: readonly KhAccountBundleRow[] = KH_ACCOUNTS,
  taxes: readonly KhTaxBundleRow[] = KH_TAXES,
  taxGroups: readonly KhTaxGroupBundleRow[] = KH_TAX_GROUPS,
): KhChartTemplateDefaults {
  const defaults: KhChartTemplateDefaults = {
    codeDigits: '5',
    company: {
      // template_kh.py:19-40, in source order.
      accountFiscalCountryId: ref('res.country', 'base.kh'),
      bankAccountCodePrefix: literal('1090'),
      cashAccountCodePrefix: literal('1080'),
      transferAccountCodePrefix: literal('1100'),
      transferAccountId: ref('account.account', 'l10n_kh_account_10902'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_kh_account_10501'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_kh_account_42800'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_kh_account_61700'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_kh_account_10901'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_kh_account_61910'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_kh_account_42910'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_kh_account_61900'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_kh_account_42900'),
      accountSaleTaxId: ref('account.tax', 'l10n_kh_tax_sale_10_m_t'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_kh_tax_purchase_10_m'),
      deferredExpenseAccountId: ref('account.account', 'l10n_kh_account_10700'),
      deferredRevenueAccountId: ref('account.account', 'l10n_kh_account_20500'),
      expenseAccountId: ref('account.account', 'l10n_kh_account_50100'),
      incomeAccountId: ref('account.account', 'l10n_kh_account_40100'),
      receivableAccountId: ref('account.account', 'l10n_kh_account_10500'),
      payableAccountId: ref('account.account', 'l10n_kh_account_20300'),
      accountStockValuationId: ref('account.account', 'l10n_kh_account_10200'),
    },
    journals: {
      // template_kh.py:47.
      bank: { defaultAccountId: ref('account.account', 'l10n_kh_account_10900') },
      // template_kh.py:48-52. km.po translates "Cash"; only the msgid is known.
      cash: {
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        defaultAccountId: ref('account.account', 'l10n_kh_account_10800'),
      },
    },
  };
  assertKhTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertKhTemplateTargets(
  defaults: KhChartTemplateDefaults,
  accounts: readonly KhAccountBundleRow[],
  taxes: readonly KhTaxBundleRow[],
  taxGroups: readonly KhTaxGroupBundleRow[],
): void {
  // base.kh has no KH bundle row of its own; the tax groups declare the KH
  // country (their country_id is base.kh), so their codes are the evidence.
  const known: Readonly<Record<KhTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: KhTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new KhTemplateError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.journals)) {
    visit(`journal.${xmlid}`, fields);
  }
}
