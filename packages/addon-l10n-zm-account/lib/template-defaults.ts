import {
  ZM_ACCOUNTS,
  ZM_TAXES,
  ZM_TAX_GROUPS,
  type ZmAccountBundleRow,
  type ZmTaxBundleRow,
  type ZmTaxGroupBundleRow,
} from './bundle';
import { ZmTemplateError } from './errors';
import { ZM_CODE_DIGITS } from './account-code';

/**
 * Chart-template defaults of l10n_zm_account template_zm.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company. Keys are the Prisma field names on
 * CompanyAccount (packages/pkg-db/prisma/models/account/sidecars.prisma); the
 * Odoo source name is the snake_case form of the same field except where the
 * doc comment says otherwise.
 *
 * Odoo keys _get_zm_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type ZmTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type ZmTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | {
      readonly kind: 'ref';
      readonly model: ZmTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type ZmTemplateFieldValues = Readonly<Record<string, ZmTemplateDefaultValue>>;

/** The ZM template defaults: `code_digits` plus the loaded company's fields. */
export interface ZmChartTemplateDefaults {
  /** _get_zm_template_data `code_digits`: account codes are padded to 7. */
  readonly codeDigits: string;
  /** _get_zm_res_company. */
  readonly company: ZmTemplateFieldValues;
}

const literal = (value: string | boolean): ZmTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: ZmTemplateRefModel, xmlid: string): ZmTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_zm.py with its xmlid target.
 *
 * _get_zm_template_data (template_zm.py:10-14) and _get_zm_res_company
 * (template_zm.py:16-39). `deferredExpenseAccountId` and
 * `deferredRevenueAccountId` have no column on CompanyAccount in the pinned
 * schema; they stay in the mapping because Odoo sets them.
 *
 * The bundle arguments exist for the fail-closed check: with the shipped ZM
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function zmChartTemplateDefaults(
  accounts: readonly ZmAccountBundleRow[] = ZM_ACCOUNTS,
  taxes: readonly ZmTaxBundleRow[] = ZM_TAXES,
  taxGroups: readonly ZmTaxGroupBundleRow[] = ZM_TAX_GROUPS,
): ZmChartTemplateDefaults {
  const defaults: ZmChartTemplateDefaults = {
    codeDigits: String(ZM_CODE_DIGITS),
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.zm'),
      bankAccountCodePrefix: literal('840000'),
      cashAccountCodePrefix: literal('840000'),
      transferAccountCodePrefix: literal('840000'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'zm_account_4210000'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'zm_account_4210000'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'zm_account_8100000'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'zm_account_3550000'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'zm_account_2700000'),
      deferredExpenseAccountId: ref('account.account', 'zm_account_8900000'),
      deferredRevenueAccountId: ref('account.account', 'zm_account_9900000'),
      accountSaleTaxId: ref('account.tax', 'zm_tax_sale_16'),
      accountPurchaseTaxId: ref('account.tax', 'zm_tax_purchase_16'),
      incomeAccountId: ref('account.account', 'zm_account_1000000'),
      expenseAccountId: ref('account.account', 'zm_account_3800000'),
      receivableAccountId: ref('account.account', 'zm_account_8000000'),
      payableAccountId: ref('account.account', 'zm_account_9000000'),
    },
  };
  assertZmTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertZmTemplateTargets(
  defaults: ZmChartTemplateDefaults,
  accounts: readonly ZmAccountBundleRow[],
  taxes: readonly ZmTaxBundleRow[],
  taxGroups: readonly ZmTaxGroupBundleRow[],
): void {
  // base.zm has no ZM bundle row of its own; the tax groups declare the ZM
  // country (their country_id is base.zm), so their country codes are the
  // evidence.
  const known: Readonly<Record<ZmTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    ),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new ZmTemplateError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
