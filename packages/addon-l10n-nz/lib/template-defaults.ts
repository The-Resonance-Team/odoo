import { NZ_ACCOUNTS, NZ_TAXES, NZ_TAX_GROUPS } from './bundle';
import { NzTemplateError } from './errors';
import type { NzTranslatedText } from './types';

/**
 * Chart-template defaults of l10n_nz template_nz.py as pure data.
 *
 * The ORM that applies them is out of scope: this module only exposes the
 * mapping a caller would write to res.company sidecars. Keys are the Prisma
 * field names of those rows; the Odoo source name is the snake_case form.
 * Odoo keys _get_nz_res_company by self.env.company.id, so the mapping
 * targets the company being loaded and carries no id.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type NzTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type NzTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean | number }
  | { readonly kind: 'text'; readonly value: NzTranslatedText }
  | { readonly kind: 'ref'; readonly model: NzTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type NzTemplateFieldValues = Readonly<Record<string, NzTemplateDefaultValue>>;

/**
 * The NZ template defaults. `company` applies to CompanyAccount, `companyMrp`
 * to CompanyMrpAccount (mrp_account declares stock_account_production_cost_id).
 */
export interface NzChartTemplateDefaults {
  /** `_get_nz_template_data` code_digits: account codes are 5 digits. */
  readonly codeDigits: string;
  readonly company: NzTemplateFieldValues;
  readonly companyMrp: NzTemplateFieldValues;
}

const literal = (value: string | boolean | number): NzTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const account = (xmlid: string): NzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});

const tax = (xmlid: string): NzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});

const country = (xmlid: string): NzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

/**
 * Every default of template_nz.py:9-40. The bundle arguments exist for the
 * fail-closed check: with the shipped NZ bundle every target resolves, and a
 * bundle missing one throws a typed unknown_template_default_target instead
 * of returning a dangling default.
 */
export function nzChartTemplateDefaults(
  accounts = NZ_ACCOUNTS,
  taxes = NZ_TAXES,
  taxGroups = NZ_TAX_GROUPS,
): NzChartTemplateDefaults {
  const defaults: NzChartTemplateDefaults = {
    codeDigits: '5',
    company: {
      // _get_nz_res_company, template_nz.py:19-38
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: country('base.nz'),
      bankAccountCodePrefix: literal('1111'),
      cashAccountCodePrefix: literal('1113'),
      transferAccountCodePrefix: literal('11170'),
      accountDefaultPosReceivableAccountId: account('nz_11220'),
      incomeCurrencyExchangeAccountId: account('nz_61630'),
      expenseCurrencyExchangeAccountId: account('nz_61630'),
      accountJournalEarlyPayDiscountLossAccountId: account('nz_61610'),
      accountJournalEarlyPayDiscountGainAccountId: account('nz_61620'),
      accountSaleTaxId: tax('nz_tax_sale_15'),
      accountPurchaseTaxId: tax('nz_tax_purchase_15'),
      fiscalyearLastMonth: literal('3'),
      fiscalyearLastDay: literal(31),
      expenseAccountId: account('nz_51110'),
      incomeAccountId: account('nz_41110'),
      receivableAccountId: account('nz_11200'),
      payableAccountId: account('nz_21200'),
      accountStockValuationId: account('nz_11330'),
    },
    companyMrp: {
      // template_nz.py:38; the column is CompanyMrpAccount's.
      stockAccountProductionCostId: account('nz_11350'),
    },
  };
  assertNzTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertNzTemplateTargets(
  defaults: NzChartTemplateDefaults,
  accounts: typeof NZ_ACCOUNTS,
  taxes: typeof NZ_TAXES,
  taxGroups: typeof NZ_TAX_GROUPS,
): void {
  // The tax groups declare the NZ country (their country_id is base.nz), so
  // their codes are the evidence for base.nz.
  const known: Readonly<Record<NzTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode === null ? [] : [`base.${row.countryCode.toLowerCase()}`],
      ),
    ),
  };
  const visit = (where: string, fields: NzTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new NzTemplateError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  visit('companyMrp', defaults.companyMrp);
}
