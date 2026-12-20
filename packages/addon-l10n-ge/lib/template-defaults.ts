import {
  GE_ACCOUNTS,
  GE_TAX_GROUPS,
  GE_TAXES,
  type GeAccountBundleRow,
  type GeTaxBundleRow,
  type GeTaxGroupBundleRow,
  type GeTranslatedText,
} from './bundle';
import { GeDataError } from './errors';

/**
 * Chart-template defaults of l10n_ge template_ge.py as pure data.
 *
 * The addon defines no loader of its own: these are the values Odoo's
 * account.chart.template applies to res.company, account.account and
 * account.journal when it loads the `ge` template. Keys are the Odoo field
 * names in their Prisma camelCase form; the Odoo source name is the snake_case
 * form of the same field. References are template xmlids, never database ids.
 *
 * _get_ge_account_journal (template_ge.py:8-14) is `journals`.
 * _get_ge_coa_account_account (template_ge.py:16-22) is `accounts`.
 * _get_ge_res_company (template_ge.py:24-52) is `company`; Odoo keys it by
 * self.env.company.id, so the id belongs to the caller.
 * _get_ge_template_data (template_ge.py:54-59) is `name` and `codeDigits`.
 * _get_account_parent_xmlid (template_ge.py:61-67) is `accountParentXmlids`:
 * a code prefix absent from the mapping falls through to the parent template.
 */

/** The model of a template reference, named by its Odoo xmlid. */
export type GeTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type GeTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: GeTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type GeTemplateFieldValues = Readonly<Record<string, GeTemplateDefaultValue>>;

/** The GE chart template's declarative defaults. */
export interface GeChartTemplateDefaults {
  /** _get_ge_template_data name; the ka.po translation is empty, so en_US only. */
  readonly name: GeTranslatedText;
  /** `code_digits`: account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** _get_ge_res_company values for the company being loaded. */
  readonly company: GeTemplateFieldValues;
  /** _get_ge_coa_account_account, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, GeTemplateFieldValues>>;
  /** _get_ge_account_journal, keyed by journal xmlid (the generic bank journal). */
  readonly journals: Readonly<Record<string, GeTemplateFieldValues>>;
  /** _get_account_parent_xmlid: code prefix -> account xmlid for template ge. */
  readonly accountParentXmlids: Readonly<Record<string, string>>;
}

const literal = (value: string | boolean): GeTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: GeTemplateRefModel, xmlid: string): GeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * The `ge` template defaults. The bundle arguments exist for the fail-closed
 * check: with the shipped GE bundle every target resolves, and a bundle
 * missing one throws a typed `unknown_template_default_target` instead of
 * returning a dangling default.
 */
export function geChartTemplateDefaults(
  accounts: readonly GeAccountBundleRow[] = GE_ACCOUNTS,
  taxes: readonly GeTaxBundleRow[] = GE_TAXES,
  taxGroups: readonly GeTaxGroupBundleRow[] = GE_TAX_GROUPS,
): GeChartTemplateDefaults {
  const defaults: GeChartTemplateDefaults = {
    // template_ge.py:57, translation empty in i18n/ka.po
    name: { en_US: 'Georgian Chart of Accounts (IFRS)' },
    // template_ge.py:58
    codeDigits: '6',
    company: {
      // template_ge.py:28-50, in source order.
      accountSaleTaxId: ref('account.tax', 'ge_vat_sale_18'),
      accountPurchaseTaxId: ref('account.tax', 'ge_vat_purchase_18'),
      accountFiscalCountryId: ref('res.country', 'base.ge'),
      bankAccountCodePrefix: literal('120'),
      transferAccountId: ref('account.account', 'ge_account_100001'),
      accountJournalSuspenseAccountId: ref('account.account', 'ge_account_120210'),
      receivableAccountId: ref('account.account', 'ge_account_140110'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'ge_account_140120'),
      accountProductionWipAccountId: ref('account.account', 'ge_account_160230'),
      accountProductionWipOverheadAccountId: ref('account.account', 'ge_account_160610'),
      accountStockValuationId: ref('account.account', 'ge_account_161003'),
      deferredExpenseAccountId: ref('account.account', 'ge_account_170910'),
      payableAccountId: ref('account.account', 'ge_account_310110'),
      deferredRevenueAccountId: ref('account.account', 'ge_account_310610'),
      incomeAccountId: ref('account.account', 'ge_account_611101'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'ge_account_710400'),
      expenseAccountId: ref('account.account', 'ge_account_749000'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'ge_account_810110'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'ge_account_810210'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'ge_account_810710'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'ge_account_820110'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'ge_account_820210'),
      // template_ge.py:50 passes the string 'True' to res.company's Boolean
      // (company.py:238); Boolean.convert_to_cache is bool(value)
      // (odoo/orm/fields_misc.py:30-31), so the effective value is true.
      taxExigibility: literal(true),
    },
    accounts: {
      // template_ge.py:18-21
      ge_account_161003: { accountStockVariationId: ref('account.account', 'ge_account_820510') },
    },
    journals: {
      // template_ge.py:10-13
      bank: { defaultAccountId: ref('account.account', 'ge_account_120110') },
    },
    accountParentXmlids: {
      // template_ge.py:63-65
      '120': 'ge_account_120000',
    },
  };
  assertGeTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertGeTemplateTargets(
  defaults: GeChartTemplateDefaults,
  accounts: readonly GeAccountBundleRow[],
  taxes: readonly GeTaxBundleRow[],
  taxGroups: readonly GeTaxGroupBundleRow[],
): void {
  // base.ge has no bundle row of its own; the tax groups declare the GE
  // country (their country_id is base.ge), so their codes are the evidence.
  const known: Readonly<Record<GeTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: GeTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new GeDataError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts))
    visit(`account.${xmlid}`, fields);
  for (const [xmlid, fields] of Object.entries(defaults.journals))
    visit(`journal.${xmlid}`, fields);
  for (const [prefix, xmlid] of Object.entries(defaults.accountParentXmlids)) {
    if (!known['account.account'].has(xmlid)) {
      throw new GeDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: accountParentXmlids.${prefix} -> account.account ${xmlid}`,
      );
    }
  }
}
