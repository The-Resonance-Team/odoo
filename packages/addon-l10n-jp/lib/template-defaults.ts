import {
  JP_ACCOUNTS,
  JP_TAXES,
  JP_TAX_GROUPS,
  type JpAccountBundleRow,
  type JpTaxBundleRow,
  type JpTaxGroupBundleRow,
  type JpTranslatedText,
} from './bundle';
import { JpTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_jp models/template_jp.py as pure data.
 *
 * The module only exposes the mapping a caller applies to res.company and its
 * account sidecars, account.account and account.journal rows; it writes
 * nothing. Keys are the Prisma field names of those rows, the camelCase form
 * of the Odoo field.
 *
 * Odoo keys _get_jp_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type JpTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type JpTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: JpTranslatedText }
  | { readonly kind: 'ref'; readonly model: JpTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type JpTemplateFieldValues = Readonly<Record<string, JpTemplateDefaultValue>>;

/**
 * The JP template defaults. `company` applies to the loaded company,
 * `accounts` and `journals` are keyed by their template xmlid (Odoo's
 * account.journal keys are the generic `bank` and `cash` journals).
 */
export interface JpChartTemplateDefaults {
  /** `_get_jp_template_data` `code_digits`: account codes are 9 characters. */
  readonly codeDigits: string;
  /** `_get_jp_res_company` (template_jp.py:15-44). */
  readonly company: JpTemplateFieldValues;
  /** `_get_jp_account_account` (template_jp.py:60-82), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, JpTemplateFieldValues>>;
  /** `_get_jp_account_journal` (template_jp.py:47-57), keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, JpTemplateFieldValues>>;
}

const literal = (value: string | boolean): JpTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: JpTranslatedText): JpTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: JpTemplateRefModel, xmlid: string): JpTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/** Every account default of _get_jp_account_account, in source order. */
const ACCOUNT_DEFAULTS: Readonly<Record<string, JpTemplateFieldValues>> = {
  l10n_jp_10A100280: { accountStockVariationId: ref('account.account', 'l10n_jp_10E100030') },
  l10n_jp_10A100310: { accountStockVariationId: ref('account.account', 'l10n_jp_10E100030') },
  l10n_jp_10A210080: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A210090'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A210180: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A210190'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A210240: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A210250'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A210360: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A210370'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A210410: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A210420'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A210620: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A210920'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A220110: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A220110'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A220130: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A220130'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200560'),
  },
  l10n_jp_10A300010: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A300010'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E300700'),
  },
  l10n_jp_10A300030: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A300030'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200580'),
  },
  l10n_jp_10A300040: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A300040'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E300240'),
  },
  l10n_jp_10A300050: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A300050'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E300220'),
  },
  l10n_jp_10A300060: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A300060'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200590'),
  },
  l10n_jp_10A300070: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A300070'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E300230'),
  },
  l10n_jp_10A220020: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A220020'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A220050: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A220050'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A220060: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A220060'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
  l10n_jp_10A220070: {
    assetDepreciationAccountId: ref('account.account', 'l10n_jp_10A220070'),
    assetExpenseAccountId: ref('account.account', 'l10n_jp_10E200220'),
  },
};

/**
 * Every default of template_jp.py with its xmlid target: _get_jp_template_data
 * (template_jp.py:9-12), _get_jp_res_company (15-44), _get_jp_account_journal
 * (47-57) and _get_jp_account_account (60-82). The bundle arguments exist for
 * the fail-closed check: with the shipped JP bundle every target resolves, and
 * a bundle missing one throws a typed `unknown_template_default_target`
 * instead of returning a dangling default.
 */
export function jpChartTemplateDefaults(
  accounts: readonly JpAccountBundleRow[] = JP_ACCOUNTS,
  taxes: readonly JpTaxBundleRow[] = JP_TAXES,
  taxGroups: readonly JpTaxGroupBundleRow[] = JP_TAX_GROUPS,
): JpChartTemplateDefaults {
  const defaults: JpChartTemplateDefaults = {
    codeDigits: '9',
    company: {
      angloSaxonAccounting: literal(false),
      accountFiscalCountryId: ref('res.country', 'base.jp'),
      bankAccountCodePrefix: literal('10A10002'),
      cashAccountCodePrefix: literal('10A10002'),
      transferAccountCodePrefix: literal('10A10002'),
      receivableAccountId: ref('account.account', 'l10n_jp_10A100092'),
      payableAccountId: ref('account.account', 'l10n_jp_10B100040'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_jp_10A100091'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_jp_10D200100'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_jp_10E300340'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_jp_10A100022'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_jp_10E300040'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_jp_10D200050'),
      incomeAccountId: ref('account.account', 'l10n_jp_10D100030'),
      expenseAccountId: ref('account.account', 'l10n_jp_10E200200'),
      accountSaleTaxId: ref('account.tax', 'l10n_jp_tax_sale_10'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_jp_tax_purchase_10'),
      transferAccountId: ref('account.account', 'l10n_jp_10A100850'),
      accountStockValuationId: ref('account.account', 'l10n_jp_10A100280'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_jp_10E300890'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_jp_10D200720'),
      deferredExpenseAccountId: ref('account.account', 'l10n_jp_10A100540'),
      deferredRevenueAccountId: ref('account.account', 'l10n_jp_10B100170'),
      accountProductionWipAccountId: ref('account.account', 'l10n_jp_10A100400'),
      accountProductionWipOverheadAccountId: ref('account.account', 'l10n_jp_10E110660'),
    },
    accounts: ACCOUNT_DEFAULTS,
    journals: {
      bank: { defaultAccountId: ref('account.account', 'l10n_jp_10A100024') },
      cash: {
        // ja.po leaves "Cash" untranslated, so only the en_US msgid is known.
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        defaultAccountId: ref('account.account', 'l10n_jp_10A100021'),
      },
    },
  };
  assertJpTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertJpTemplateTargets(
  defaults: JpChartTemplateDefaults,
  accounts: readonly JpAccountBundleRow[],
  taxes: readonly JpTaxBundleRow[],
  taxGroups: readonly JpTaxGroupBundleRow[],
): void {
  // base.jp has no JP bundle row of its own; the tax groups declare the JP
  // country (their country_id is base.jp), so their codes are the evidence.
  const known: Readonly<Record<JpTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: JpTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new JpTemplateError(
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
