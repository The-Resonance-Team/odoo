import {
  TZ_ACCOUNTS,
  TZ_TAXES,
  TZ_TAX_GROUPS,
  type TzAccountBundleRow,
  type TzTaxBundleRow,
  type TzTaxGroupBundleRow,
} from './bundle';

/**
 * Chart-template defaults of l10n_tz_account template_tz.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company (the Company/CompanyAccount sidecars) and
 * account.account rows. Keys are the Prisma field names of those rows; the
 * Odoo source name is the snake_case form of the same field except where the
 * doc comment says otherwise.
 *
 * Odoo keys _get_tz_res_company by self.env.company.id (template_tz.py:18);
 * the mapping targets the company being loaded, so the id is the caller's.
 *
 * No validator, partner/company country helper, export decision, domain or
 * context builder exists in this addon: template_tz.py is its only Python.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type TzTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type TzTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | {
      readonly kind: 'ref';
      readonly model: TzTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type TzTemplateFieldValues = Readonly<Record<string, TzTemplateDefaultValue>>;

/**
 * The TZ template defaults. `company` applies to the loaded company and
 * `accounts` is keyed by its account-module template xmlid.
 */
export interface TzChartTemplateDefaults {
  /** _get_tz_template_data `code_digits`: account codes normalize to width 4. */
  readonly codeDigits: string;
  /**
   * _get_tz_res_company (template_tz.py:15-36). `deferredExpenseAccountId` and
   * `deferredRevenueAccountId` have no column anywhere in the pinned schema;
   * they are recorded for parity and skipped by a loader that maps fields.
   */
  readonly company: TzTemplateFieldValues;
  /** _get_tz_account_account (template_tz.py:38-44), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, TzTemplateFieldValues>>;
}

/** Raised when a default points at a row the shipped bundle does not contain. */
export class TzTemplateDefaultError extends Error {
  readonly code = 'unknown_template_default_target';

  constructor(message: string) {
    super(message);
    this.name = 'TzTemplateDefaultError';
  }
}

const literal = (value: string | boolean): TzTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: TzTemplateRefModel, xmlid: string): TzTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_tz.py (44 lines) with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped TZ bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function tzChartTemplateDefaults(
  accounts: readonly TzAccountBundleRow[] = TZ_ACCOUNTS,
  taxes: readonly TzTaxBundleRow[] = TZ_TAXES,
  taxGroups: readonly TzTaxGroupBundleRow[] = TZ_TAX_GROUPS,
): TzChartTemplateDefaults {
  const defaults: TzChartTemplateDefaults = {
    codeDigits: '4',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.tz'),
      cashAccountCodePrefix: literal('101'),
      bankAccountCodePrefix: literal('103'),
      transferAccountCodePrefix: literal('105'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'tz_155'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'tz_671'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'tz_672'),
      deferredRevenueAccountId: ref('account.account', 'tz_181'),
      deferredExpenseAccountId: ref('account.account', 'tz_342'),
      accountSaleTaxId: ref('account.tax', 'VAT_S_TAXABLE_18'),
      accountPurchaseTaxId: ref('account.tax', 'VAT_P_TAXABLE_18'),
      expenseAccountId: ref('account.account', 'tz_510'),
      incomeAccountId: ref('account.account', 'tz_400'),
      receivableAccountId: ref('account.account', 'tz_190'),
      payableAccountId: ref('account.account', 'tz_311'),
      accountStockValuationId: ref('account.account', 'tz_172'),
    },
    accounts: {
      tz_172: {
        accountStockVariationId: ref('account.account', 'tz_521'),
      },
    },
  };
  assertTzTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertTzTemplateTargets(
  defaults: TzChartTemplateDefaults,
  accounts: readonly TzAccountBundleRow[],
  taxes: readonly TzTaxBundleRow[],
  taxGroups: readonly TzTaxGroupBundleRow[],
): void {
  // base.tz has no TZ bundle row of its own; the tax groups declare the TZ
  // country (their country_id is base.tz), so their codes are the evidence.
  const known: Readonly<Record<TzTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: TzTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new TzTemplateDefaultError(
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
