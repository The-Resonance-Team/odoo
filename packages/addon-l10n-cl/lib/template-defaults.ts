import {
  CL_ACCOUNTS,
  CL_TAXES,
  CL_TAX_GROUPS,
  type ClAccountBundleRow,
  type ClTaxBundleRow,
} from './chart';
import type { ClTranslatedText } from './i18n';

/**
 * Chart-template defaults of l10n_cl template_cl.py as pure data.
 *
 * Odoo keys _get_cl_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's. The loader remains the
 * only writer: this module only exposes the mapping a caller applies to
 * res.company (the Company/CompanyAccount sidecars), account.account and
 * account.journal rows. Keys are the Prisma field names of those rows; the
 * Odoo source name is the snake_case form of the same field except where the
 * doc comment says otherwise.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type ClTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type ClTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean | number }
  | { readonly kind: 'text'; readonly value: ClTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: ClTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type ClTemplateFieldValues = Readonly<Record<string, ClTemplateDefaultValue>>;

export interface ClChartTemplateDefaults {
  /** `_get_cl_template_data` (template_cl.py:10-14) `code_digits`: codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_cl_res_company` (template_cl.py:16-42). */
  readonly company: ClTemplateFieldValues;
  /** `_get_cl_account_account` (template_cl.py:44-57), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, ClTemplateFieldValues>>;
  /** `_get_cl_account_journal` (template_cl.py:59-68), keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, ClTemplateFieldValues>>;
}

const literal = (value: string | boolean | number): ClTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (value: ClTranslatedText): ClTemplateDefaultValue => ({ kind: 'text', value });
const ref = (model: ClTemplateRefModel, xmlid: string): ClTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_cl.py. The bundle arguments exist for the
 * fail-closed check: with the shipped CL data every target resolves, and a
 * bundle missing one throws an `unknown_template_default_target` error instead
 * of returning a dangling default.
 */
export function clChartTemplateDefaults(
  accounts: readonly ClAccountBundleRow[] = CL_ACCOUNTS,
  taxes: readonly ClTaxBundleRow[] = CL_TAXES,
  countryXmlids: readonly string[] = CL_TAX_GROUPS.map(
    (group) => `base.${(group.countryCode ?? '').toLowerCase()}`,
  ),
): ClChartTemplateDefaults {
  const defaults: ClChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.cl'),
      bankAccountCodePrefix: literal('1101'),
      cashAccountCodePrefix: literal('1101'),
      transferAccountCodePrefix: literal('117'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'account_110421'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'account_320265'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'account_410195'),
      taxCalculationRoundingMethod: literal('round_globally'),
      accountSaleTaxId: ref('account.tax', 'ITAX_19'),
      accountPurchaseTaxId: ref('account.tax', 'OTAX_19'),
      deferredExpenseAccountId: ref('account.account', 'account_110820'),
      expenseAccountId: ref('account.account', 'account_410235'),
      incomeAccountId: ref('account.account', 'account_310115'),
      receivableAccountId: ref('account.account', 'account_110310'),
      payableAccountId: ref('account.account', 'account_210210'),
      downpaymentAccountId: ref('account.account', 'account_310140'),
      withholdingTaxBaseAccountId: ref('account.account', 'account_210715'),
      accountStockValuationId: ref('account.account', 'account_110612'),
      accountProductionWipAccountId: ref('account.account', 'account_110660'),
      accountProductionWipOverheadAccountId: ref('account.account', 'account_410255'),
    },
    accounts: {
      account_110612: {
        accountStockExpenseId: ref('account.account', 'account_410230'),
        accountStockVariationId: ref('account.account', 'account_603100'),
      },
      account_110625: {
        assetDepreciationAccountId: ref('account.account', 'account_121310'),
        assetExpenseAccountId: ref('account.account', 'account_410141'),
      },
      account_110730: {
        assetDepreciationAccountId: ref('account.account', 'account_121310'),
        assetExpenseAccountId: ref('account.account', 'account_420120'),
      },
      account_121110: {
        assetDepreciationAccountId: ref('account.account', 'account_121310'),
        assetExpenseAccountId: ref('account.account', 'account_410141'),
      },
      account_121120: {
        assetDepreciationAccountId: ref('account.account', 'account_121320'),
        assetExpenseAccountId: ref('account.account', 'account_410141'),
      },
      account_121130: {
        assetDepreciationAccountId: ref('account.account', 'account_121330'),
        assetExpenseAccountId: ref('account.account', 'account_410141'),
      },
      account_150405: {
        assetDepreciationAccountId: ref('account.account', 'account_121330'),
        assetExpenseAccountId: ref('account.account', 'account_420120'),
      },
    },
    journals: {
      domestic_purchase: {
        name: text({ en_US: 'Domestic Purchases' }),
        code: literal('DMP'),
        type: literal('purchase'),
        sequence: literal(2),
        l10nLatamUseDocuments: literal(true),
        defaultAccountId: ref('account.account', 'account_410235'),
      },
    },
  };
  assertClTemplateTargets(defaults, accounts, taxes, countryXmlids);
  return defaults;
}

function assertClTemplateTargets(
  defaults: ClChartTemplateDefaults,
  accounts: readonly ClAccountBundleRow[],
  taxes: readonly ClTaxBundleRow[],
  countryXmlids: readonly string[],
): void {
  const known: Readonly<Record<ClTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(countryXmlids),
  };
  const visit = (where: string, fields: ClTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new Error(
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
