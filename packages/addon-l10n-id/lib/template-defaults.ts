import {
  ID_ACCOUNTS,
  ID_TAX_GROUPS,
  ID_TAXES,
  type IdAccountBundleRow,
  type IdTaxBundleRow,
  type IdTaxGroupBundleRow,
  type IdTranslatedText,
} from './bundle';
import { IdLocalizationError } from './errors';

/**
 * Chart-template defaults of l10n_id models/template_id.py as pure data.
 *
 * The mapping is what a loader applies to res.company, account.account,
 * account.journal and account.cash.rounding rows. Keys are the Odoo field
 * names; the caller maps them to its own columns. Odoo keys
 * _get_id_res_company by self.env.company.id and the cash rounding's
 * company_id by the same id, so those values are the `company` marker: the
 * caller substitutes the company being loaded.
 *
 * Source: odoo-old/addons/l10n_id/models/template_id.py:9-95.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type IdTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type IdTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean | number }
  | { readonly kind: 'text'; readonly value: IdTranslatedText }
  | { readonly kind: 'ref'; readonly model: IdTemplateRefModel; readonly xmlid: string }
  | { readonly kind: 'company' };

/** A row's field-name to default-value mapping. */
export type IdTemplateFieldValues = Readonly<Record<string, IdTemplateDefaultValue>>;

/**
 * The ID template defaults. `company` applies to the loaded company,
 * `accounts` is keyed by account xmlid, `journals` by Odoo's generic journal
 * xmlid and `cashRounding` by the rounding xmlid.
 */
export interface IdChartTemplateDefaults {
  /** `_get_id_template_data` `code_digits`: account codes are 8 digits. */
  readonly codeDigits: string;
  /** `_get_id_res_company` (template_id.py:15-46). */
  readonly company: IdTemplateFieldValues;
  /** `_get_id_account_account` (template_id.py:48-71). */
  readonly accounts: Readonly<Record<string, IdTemplateFieldValues>>;
  /** `_get_id_account_journal` (template_id.py:73-82). */
  readonly journals: Readonly<Record<string, IdTemplateFieldValues>>;
  /** `_get_id_account_cash_rounding` (template_id.py:84-95). */
  readonly cashRounding: Readonly<Record<string, IdTemplateFieldValues>>;
}

const literal = (value: string | boolean | number): IdTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: IdTranslatedText): IdTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: IdTemplateRefModel, xmlid: string): IdTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const company = (): IdTemplateDefaultValue => ({ kind: 'company' });

/**
 * Every default of template_id.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped ID bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function idChartTemplateDefaults(
  accounts: readonly IdAccountBundleRow[] = ID_ACCOUNTS,
  taxes: readonly IdTaxBundleRow[] = ID_TAXES,
  taxGroups: readonly IdTaxGroupBundleRow[] = ID_TAX_GROUPS,
): IdChartTemplateDefaults {
  const defaults: IdChartTemplateDefaults = {
    codeDigits: '8',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.id'),
      bankAccountCodePrefix: literal('1112'),
      cashAccountCodePrefix: literal('1111'),
      transferAccountId: ref('account.account', 'l10n_id_19999991'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_id_99900002'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_id_99900001'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_id_11210011'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_id_81100030'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_id_91100020'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_id_11120001'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_id_99900003'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_id_99900004'),
      accountSaleTaxId: ref('account.tax', 'tax_ST4'),
      accountPurchaseTaxId: ref('account.tax', 'tax_PT4'),
      expenseAccountId: ref('account.account', 'l10n_id_51000010'),
      incomeAccountId: ref('account.account', 'l10n_id_41000010'),
      receivableAccountId: ref('account.account', 'l10n_id_11210010'),
      payableAccountId: ref('account.account', 'l10n_id_21100010'),
      accountStockValuationId: ref('account.account', 'l10n_id_11300180'),
      deferredExpenseAccountId: ref('account.account', 'l10n_id_11210040'),
      deferredRevenueAccountId: ref('account.account', 'l10n_id_28110030'),
      accountBillsToReceiveId: ref('account.account', 'l10n_id_25110120'),
      accountBilledNotReceivedId: ref('account.account', 'l10n_id_11210040'),
      accountInvoicesToIssueId: ref('account.account', 'l10n_id_11210050'),
      accountInvoicedNotDeliveredId: ref('account.account', 'l10n_id_28110030'),
    },
    accounts: {
      l10n_id_11300180: {
        accountStockExpenseId: ref('account.account', 'l10n_id_66110100'),
        accountStockVariationId: ref('account.account', 'l10n_id_66110130'),
      },
      l10n_id_12210200: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281200'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100010'),
      },
      l10n_id_12210210: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281210'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100020'),
      },
      l10n_id_12210300: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281300'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100030'),
      },
      l10n_id_12210310: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281310'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100040'),
      },
      l10n_id_12210320: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281320'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100050'),
      },
      l10n_id_12210400: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281400'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100060'),
      },
      l10n_id_12210410: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281410'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100070'),
      },
      l10n_id_12210420: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281420'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100080'),
      },
      l10n_id_12210430: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281430'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100090'),
      },
      l10n_id_12210500: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281500'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100100'),
      },
      l10n_id_12210510: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281510'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100110'),
      },
      l10n_id_12210600: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281600'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100120'),
      },
      l10n_id_12210610: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281610'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100130'),
      },
      l10n_id_12210620: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281620'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100140'),
      },
      l10n_id_12210630: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281630'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100150'),
      },
      l10n_id_12210700: {
        assetDepreciationAccountId: ref('account.account', 'l10n_id_12281700'),
        assetExpenseAccountId: ref('account.account', 'l10n_id_67100160'),
      },
    },
    journals: {
      bank: { defaultAccountId: ref('account.account', 'l10n_id_11120004') },
      cash: {
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        defaultAccountId: ref('account.account', 'l10n_id_11110001'),
      },
    },
    cashRounding: {
      cash_rounding_id_half_up: {
        name: text({
          en_US: 'Tax Amount Rounding (IDR)',
          id: 'Pembulatan Jumlah Pajak (IDR)',
        }),
        rounding: literal(1.0),
        companyId: company(),
        profitAccountId: ref('account.account', 'l10n_id_81100040'),
        lossAccountId: ref('account.account', 'l10n_id_69000000'),
      },
    },
  };
  assertIdTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertIdTemplateTargets(
  defaults: IdChartTemplateDefaults,
  accounts: readonly IdAccountBundleRow[],
  taxes: readonly IdTaxBundleRow[],
  taxGroups: readonly IdTaxGroupBundleRow[],
): void {
  const known: Readonly<Record<IdTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.map((row) => row.countryXmlid).filter((xmlid): xmlid is string => xmlid !== null),
    ),
  };
  const visit = (where: string, fields: IdTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new IdLocalizationError(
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
  for (const [xmlid, fields] of Object.entries(defaults.cashRounding)) {
    visit(`cash.rounding.${xmlid}`, fields);
  }
}
