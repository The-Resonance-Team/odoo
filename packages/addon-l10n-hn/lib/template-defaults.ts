import {
  HN_ACCOUNTS,
  HN_TAX_GROUPS,
  HN_TAXES,
  type HnAccountBundleRow,
  type HnTaxBundleRow,
  type HnTaxGroupBundleRow,
} from './bundle';
import { HnTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_hn models/template_hn.py as pure data.
 *
 * This module is the mapping a caller applies to res.company (the
 * Company/CompanyAccount sidecars) and account.account rows; it writes
 * nothing. Keys are the Prisma field names of those rows; the Odoo source name
 * is the snake_case form of the same field.
 *
 * Odoo keys _get_hn_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type HnTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type HnTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: HnTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type HnTemplateFieldValues = Readonly<Record<string, HnTemplateDefaultValue>>;

/**
 * The HN template defaults. `company` applies to the loaded company;
 * `accounts` is keyed by the account-module template xmlid.
 */
export interface HnChartTemplateDefaults {
  /** `_get_hn_template_data` `code_digits`: account codes are padded to 9. */
  readonly codeDigits: string;
  /** `_get_hn_res_company`, template_hn.py:15-36. */
  readonly company: HnTemplateFieldValues;
  /** `_get_hn_account_account`, template_hn.py:38-45, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, HnTemplateFieldValues>>;
}

const literal = (value: string | boolean): HnTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: HnTemplateRefModel, xmlid: string): HnTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_hn.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped HN bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function hnChartTemplateDefaults(
  accounts: readonly HnAccountBundleRow[] = HN_ACCOUNTS,
  taxes: readonly HnTaxBundleRow[] = HN_TAXES,
  taxGroups: readonly HnTaxGroupBundleRow[] = HN_TAX_GROUPS,
): HnChartTemplateDefaults {
  const defaults: HnChartTemplateDefaults = {
    // _get_hn_template_data, template_hn.py:9-13.
    codeDigits: '9',
    company: {
      // _get_hn_res_company, template_hn.py:19-34.
      accountFiscalCountryId: ref('res.country', 'base.hn'),
      bankAccountCodePrefix: literal('1.1.01.'),
      cashAccountCodePrefix: literal('1.1.01.'),
      transferAccountCodePrefix: literal('1.1.01.00'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'cta110205'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'cta410103'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'cta710101'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'cta620202'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'cta420102'),
      accountSaleTaxId: ref('account.tax', 'impuestos_plantilla_isv_por_pagar'),
      accountPurchaseTaxId: ref('account.tax', 'impuestos_plantilla_isv_por_cobrar'),
      incomeAccountId: ref('account.account', 'cta410101'),
      expenseAccountId: ref('account.account', 'cta510101'),
      receivableAccountId: ref('account.account', 'cta110201'),
      payableAccountId: ref('account.account', 'cta210101'),
      accountStockValuationId: ref('account.account', 'cta130601'),
    },
    accounts: {
      // _get_hn_account_account, template_hn.py:41-44.
      cta130601: {
        accountStockExpenseId: ref('account.account', 'cta510101'),
        accountStockVariationId: ref('account.account', 'cta620201'),
      },
    },
  };
  assertHnTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertHnTemplateTargets(
  defaults: HnChartTemplateDefaults,
  accounts: readonly HnAccountBundleRow[],
  taxes: readonly HnTaxBundleRow[],
  taxGroups: readonly HnTaxGroupBundleRow[],
): void {
  // base.hn has no HN bundle row of its own; the tax groups declare the HN
  // country (their country_id is base.hn), so their codes are the evidence.
  const known: Readonly<Record<HnTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: HnTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new HnTemplateError(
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
}
