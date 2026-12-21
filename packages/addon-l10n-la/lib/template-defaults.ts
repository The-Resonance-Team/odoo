import type { LaTranslatedText } from './bundle';

/**
 * Chart-template defaults of l10n_la template_la.py as pure data.
 *
 * This module only exposes the mapping a caller applies to res.company (the
 * Company/CompanyAccount sidecars), account.account and account.journal rows;
 * it writes nothing. Keys are the Prisma field names of those rows; the Odoo
 * source name is the snake_case form of the same field except where a doc
 * comment says otherwise.
 *
 * Odoo keys _get_la_res_company by self.env.company.id (template_la.py:19):
 * the mapping targets the company being loaded, so the id is the caller's and
 * is not part of the returned value.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type LaTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type LaTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: LaTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: LaTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type LaTemplateFieldValues = Readonly<Record<string, LaTemplateDefaultValue>>;

/** The LA template defaults, from the four @template methods of template_la.py. */
export interface LaChartTemplateDefaults {
  /** `_get_la_template_data` code_digits: official codes are kept, 3 is the shortest. */
  readonly codeDigits: string;
  /** `_get_la_res_company` (template_la.py:16-45). */
  readonly company: LaTemplateFieldValues;
  /** `_get_la_account_account`, keyed by account xmlid (template_la.py:67-93). */
  readonly accounts: Readonly<Record<string, LaTemplateFieldValues>>;
  /** `_get_la_account_journal`, keyed by the generic journal xmlid (template_la.py:56-65). */
  readonly journals: Readonly<Record<string, LaTemplateFieldValues>>;
}

const literal = (value: string | boolean): LaTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: LaTranslatedText): LaTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: LaTemplateRefModel, xmlid: string): LaTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every chart-template default of l10n_la's template_la.py.
 *
 * taxExigibility is the source string 'True' (template_la.py:43); Odoo's Boolean
 * conversion turns it into true for the Boolean column.
 */
export function laChartTemplateDefaults(): LaChartTemplateDefaults {
  return {
    // _get_la_template_data, template_la.py:9-14.
    codeDigits: '3',
    // _get_la_res_company, template_la.py:16-45.
    company: {
      accountFiscalCountryId: ref('res.country', 'base.la'),
      bankAccountCodePrefix: literal('102'),
      cashAccountCodePrefix: literal('101'),
      transferAccountCodePrefix: literal('58'),
      receivableAccountId: ref('account.account', 'l10n_la_account_1211'),
      payableAccountId: ref('account.account', 'l10n_la_account_401'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_la_account_1211'),
      incomeAccountId: ref('account.account', 'l10n_la_account_707'),
      expenseAccountId: ref('account.account', 'l10n_la_account_607'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_la_account_763'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_la_account_663'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_la_account_518'),
      transferAccountId: ref('account.account', 'l10n_la_account_583'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_la_account_758'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_la_account_658'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_la_account_762'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_la_account_662'),
      deferredExpenseAccountId: ref('account.account', 'l10n_la_account_146'),
      deferredRevenueAccountId: ref('account.account', 'l10n_la_account_447'),
      accountStockValuationId: ref('account.account', 'l10n_la_account_137'),
      accountProductionWipAccountId: ref('account.account', 'l10n_la_account_1331'),
      accountSaleTaxId: ref('account.tax', 'l10n_la_tax_sale_vat_10'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_la_tax_purchase_vat_10'),
      taxExigibility: literal('True'),
    },
    // _get_la_account_account, template_la.py:67-93.
    accounts: {
      l10n_la_account_137: {
        accountStockVariationId: ref('account.account', 'l10n_la_account_607'),
      },
      l10n_la_account_222: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_2822'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68222'),
      },
      l10n_la_account_223: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_2823'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68223'),
      },
      l10n_la_account_224: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_2824'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68224'),
      },
      l10n_la_account_225: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_2825'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68225'),
      },
      l10n_la_account_2411: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28411'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68211'),
      },
      l10n_la_account_2412: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28412'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68212'),
      },
      l10n_la_account_2413: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28413'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68213'),
      },
      l10n_la_account_2414: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28414'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68214'),
      },
      l10n_la_account_2417: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28417'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68217'),
      },
      l10n_la_account_2418: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28418'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68218'),
      },
      l10n_la_account_2421: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28421'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68321'),
      },
      l10n_la_account_2422: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28422'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68322'),
      },
      l10n_la_account_2423: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28423'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68323'),
      },
      l10n_la_account_2428: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28428'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68328'),
      },
      l10n_la_account_2431: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28431'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68231'),
      },
      l10n_la_account_2432: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28432'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68232'),
      },
      l10n_la_account_2433: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28433'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68233'),
      },
      l10n_la_account_2434: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28434'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68234'),
      },
      l10n_la_account_2438: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_28438'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68238'),
      },
      l10n_la_account_251: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_2851'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68251'),
      },
      l10n_la_account_252: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_2852'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68252'),
      },
      l10n_la_account_258: {
        assetDepreciationAccountId: ref('account.account', 'l10n_la_account_2858'),
        assetExpenseAccountId: ref('account.account', 'l10n_la_account_68258'),
      },
    },
    // _get_la_account_journal, template_la.py:56-65.
    journals: {
      bank: { defaultAccountId: ref('account.account', 'l10n_la_account_1021') },
      cash: {
        // self.env._("Cash"): the English source string; the translation is runtime.
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        defaultAccountId: ref('account.account', 'l10n_la_account_1011'),
      },
    },
  };
}

/**
 * `_get_account_parent_xmlid` for the Laos template (template_la.py:47-54).
 *
 * For template 'la' the bank, cash and transfer account prefixes map to their
 * chart roots; any other prefix or template returns null, which is Odoo's
 * base implementation (`super()` returns None, chart_template.py:889-890).
 * Another localization could override that base, so null means "no LA value".
 */
export function laAccountParentXmlid(codePrefix: string, templateCode: string): string | null {
  if (templateCode !== 'la') return null;
  return (
    {
      '101': 'l10n_la_account_101',
      '102': 'l10n_la_account_102',
      '58': 'l10n_la_account_58',
    }[codePrefix] ?? null
  );
}
