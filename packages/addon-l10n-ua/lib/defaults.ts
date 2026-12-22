import {
  UA_ACCOUNTS,
  UA_TAX_GROUPS,
  UA_TAXES,
  type UaAccountBundleRow,
  type UaTaxBundleRow,
  type UaTaxGroupBundleRow,
  type UaTranslatedText,
} from './bundle';
import { UaChartError } from './errors';

/**
 * Chart-template defaults of l10n_ua models/template_ua_psbo.py as pure data.
 *
 * The mapping targets the company being loaded (Odoo keys
 * _get_ua_psbo_res_company by self.env.company.id), so the id is the caller's.
 * Keys are the Prisma field names of the target rows; the Odoo source name is
 * the snake_case form of the same field.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type UaTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type UaTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: UaTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: UaTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type UaTemplateFieldValues = Readonly<Record<string, UaTemplateDefaultValue>>;

/**
 * The UA template defaults. `company` applies to the loaded company;
 * `accounts` is keyed by the account-module template xmlid.
 */
export interface UaChartTemplateDefaults {
  /** `_get_ua_psbo_template_data` `name` (template_ua_psbo.py:12). */
  readonly templateName: UaTranslatedText;
  /** `_get_ua_psbo_template_data` `code_digits`: codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_ua_psbo_res_company` (template_ua_psbo.py:16-37). */
  readonly company: UaTemplateFieldValues;
  /** `_get_ua_psbo_account_account`, keyed by account xmlid (template_ua_psbo.py:39-46). */
  readonly accounts: Readonly<Record<string, UaTemplateFieldValues>>;
}

/**
 * `_('IFRS Chart of Accounts')` (template_ua_psbo.py:12) with its uk
 * translation from i18n/uk.po.
 */
export const UA_TEMPLATE_NAME: UaTranslatedText = {
  en_US: 'IFRS Chart of Accounts',
  uk_UA: 'План рахунків ПСБО',
};

const literal = (value: string | boolean): UaTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: UaTemplateRefModel, xmlid: string): UaTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_ua_psbo.py (46 lines) with its xmlid target. The
 * bundle arguments exist for the fail-closed check: with the shipped UA bundle
 * every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function uaChartTemplateDefaults(
  accounts: readonly UaAccountBundleRow[] = UA_ACCOUNTS,
  taxes: readonly UaTaxBundleRow[] = UA_TAXES,
  taxGroups: readonly UaTaxGroupBundleRow[] = UA_TAX_GROUPS,
): UaChartTemplateDefaults {
  const defaults: UaChartTemplateDefaults = {
    templateName: UA_TEMPLATE_NAME,
    codeDigits: '6',
    company: {
      angloSaxonAccounting: literal(true),
      displayInvoiceAmountTotalWords: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.ua'),
      bankAccountCodePrefix: literal('311'),
      cashAccountCodePrefix: literal('301'),
      transferAccountCodePrefix: literal('333'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'ua_psbp_366'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'ua_psbp_711'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'ua_psbp_942'),
      accountSaleTaxId: ref('account.tax', 'sale_tax_template_vat20_psbo'),
      accountPurchaseTaxId: ref('account.tax', 'purchase_tax_template_vat20_psbo'),
      expenseAccountId: ref('account.account', 'ua_psbp_901'),
      incomeAccountId: ref('account.account', 'ua_psbp_701'),
      receivableAccountId: ref('account.account', 'ua_psbp_361'),
      payableAccountId: ref('account.account', 'ua_psbp_631'),
      accountStockValuationId: ref('account.account', 'ua_psbp_201'),
    },
    accounts: {
      ua_psbp_201: {
        accountStockExpenseId: ref('account.account', 'ua_psbp_808'),
        accountStockVariationId: ref('account.account', 'ua_psbp_801'),
      },
    },
  };
  assertUaTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertUaTemplateTargets(
  defaults: UaChartTemplateDefaults,
  accounts: readonly UaAccountBundleRow[],
  taxes: readonly UaTaxBundleRow[],
  taxGroups: readonly UaTaxGroupBundleRow[],
): void {
  // base.ua has no UA bundle row of its own; the tax groups declare the UA
  // country (their country_id is base.ua), so their codes are the evidence.
  const known: Readonly<Record<UaTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: UaTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new UaChartError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) visit(xmlid, fields);
}
