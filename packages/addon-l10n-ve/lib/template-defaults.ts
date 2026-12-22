import {
  VE_ACCOUNTS,
  VE_TAX_GROUPS,
  VE_TAXES,
  type VeAccountBundleRow,
  type VeTaxBundleRow,
  type VeTaxGroupBundleRow,
} from './bundle';
import { VeLoadError } from './errors';

/**
 * Chart-template defaults of l10n_ve template_ve.py as pure data.
 *
 * The values are the mapping a caller applies to res.company (CompanyAccount)
 * and account.account rows. Keys are the Prisma field names of those rows; the
 * Odoo source name is the snake_case form of the same field.
 *
 * Odoo keys _get_ve_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type VeTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type VeTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | {
      readonly kind: 'ref';
      readonly model: VeTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type VeTemplateFieldValues = Readonly<Record<string, VeTemplateDefaultValue>>;

/**
 * The VE template defaults. `company` applies to the loaded company and
 * `accounts` is keyed by account xmlid. template_ve.py defines no journal
 * defaults.
 */
export interface VeChartTemplateDefaults {
  /** `_get_ve_template_data` `code_digits`: account codes are 7 digits. */
  readonly codeDigits: string;
  /** `_get_ve_res_company` (template_ve.py:15-34). */
  readonly company: VeTemplateFieldValues;
  /** `_get_ve_account_account` (template_ve.py:36-42), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, VeTemplateFieldValues>>;
}

const literal = (value: string | boolean): VeTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: VeTemplateRefModel, xmlid: string): VeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_ve.py with its xmlid target: `code_digits` 7
 * (template_ve.py:9-13), the 14 res.company values (:15-34) and the one
 * account override (:36-42). The bundle arguments exist for the fail-closed
 * check: with the shipped VE bundle every target resolves, and a bundle
 * missing one throws a typed `unknown_template_default_target` instead of
 * returning a dangling default.
 */
export function veChartTemplateDefaults(
  accounts: readonly VeAccountBundleRow[] = VE_ACCOUNTS,
  taxes: readonly VeTaxBundleRow[] = VE_TAXES,
  taxGroups: readonly VeTaxGroupBundleRow[] = VE_TAX_GROUPS,
): VeChartTemplateDefaults {
  const defaults: VeChartTemplateDefaults = {
    codeDigits: '7',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.ve'),
      bankAccountCodePrefix: literal('1113'),
      cashAccountCodePrefix: literal('1111'),
      transferAccountCodePrefix: literal('1129003'),
      accountDefaultPosReceivableAccountId: ref(
        'account.account',
        'account_activa_account_1122003',
      ),
      incomeCurrencyExchangeAccountId: ref('account.account', 'account_activa_account_9212003'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'account_activa_account_9113006'),
      accountSaleTaxId: ref('account.tax', 'tax3sale'),
      accountPurchaseTaxId: ref('account.tax', 'tax3purchase'),
      expenseAccountId: ref('account.account', 'account_activa_account_7151001'),
      incomeAccountId: ref('account.account', 'account_activa_account_5111001'),
      receivableAccountId: ref('account.account', 'account_activa_account_1122001'),
      payableAccountId: ref('account.account', 'account_activa_account_2122001'),
      accountStockValuationId: ref('account.account', 'account_activa_account_1131002'),
    },
    accounts: {
      account_activa_account_1131002: {
        accountStockVariationId: ref('account.account', 'account_activa_account_6121000'),
      },
    },
  };
  assertVeTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertVeTemplateTargets(
  defaults: VeChartTemplateDefaults,
  accounts: readonly VeAccountBundleRow[],
  taxes: readonly VeTaxBundleRow[],
  taxGroups: readonly VeTaxGroupBundleRow[],
): void {
  // base.ve has no VE bundle row of its own; the tax groups declare the VE
  // country (their country_id is base.ve), so their codes are the evidence.
  const known: Readonly<Record<VeTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: VeTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new VeLoadError(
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
