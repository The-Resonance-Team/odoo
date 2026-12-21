import {
  MN_ACCOUNTS,
  MN_TAX_GROUPS,
  MN_TAXES,
  type MnAccountBundleRow,
  type MnTaxBundleRow,
  type MnTaxGroupBundleRow,
} from './bundle';
import { MnBundleError } from './errors';

/**
 * Chart-template defaults of l10n_mn template_mn.py as pure data
 * (template_mn.py:9-37).
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company. Keys are the Prisma field names of the
 * company/company-account rows; the Odoo source name is the snake_case form of
 * the same field. Odoo keys _get_mn_res_company by self.env.company.id, so the
 * mapping targets the company being loaded and the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type MnTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type MnTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: MnTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type MnTemplateFieldValues = Readonly<Record<string, MnTemplateDefaultValue>>;

/** The MN template defaults: account-code width and the loaded company's values. */
export interface MnChartTemplateDefaults {
  /** `_get_mn_template_data` `code_digits`: account codes are padded to 8. */
  readonly codeDigits: string;
  /** `_get_mn_res_company` (template_mn.py:15-37). */
  readonly company: MnTemplateFieldValues;
}

const literal = (value: string | boolean): MnTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: MnTemplateRefModel, xmlid: string): MnTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_mn.py. The bundle arguments exist for the
 * fail-closed check: with the shipped MN bundle every target resolves, and a
 * bundle missing one throws `unknown_template_default_target` instead of
 * returning a dangling default.
 */
export function mnChartTemplateDefaults(
  accounts: readonly MnAccountBundleRow[] = MN_ACCOUNTS,
  taxes: readonly MnTaxBundleRow[] = MN_TAXES,
  taxGroups: readonly MnTaxGroupBundleRow[] = MN_TAX_GROUPS,
): MnChartTemplateDefaults {
  const defaults: MnChartTemplateDefaults = {
    codeDigits: '8',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.mn'),
      bankAccountCodePrefix: literal('11'),
      cashAccountCodePrefix: literal('10'),
      transferAccountCodePrefix: literal('1109'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'account_template_1201_0202'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'account_template_5301_0201'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'account_template_5302_0201'),
      accountJournalEarlyPayDiscountLossAccountId: ref(
        'account.account',
        'account_template_5701_0201',
      ),
      accountJournalEarlyPayDiscountGainAccountId: ref(
        'account.account',
        'account_template_5701_0101',
      ),
      accountSaleTaxId: ref('account.tax', 'account_tax_sale_vat1'),
      accountPurchaseTaxId: ref('account.tax', 'account_tax_purchase_vat1'),
      expenseAccountId: ref('account.account', 'account_template_6101_0101'),
      incomeAccountId: ref('account.account', 'account_template_5101_0101'),
      receivableAccountId: ref('account.account', 'account_template_1201_0201'),
      payableAccountId: ref('account.account', 'account_template_3101_0201'),
      accountStockValuationId: ref('account.account', 'account_template_1401_0101'),
    },
  };
  assertMnTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertMnTemplateTargets(
  defaults: MnChartTemplateDefaults,
  accounts: readonly MnAccountBundleRow[],
  taxes: readonly MnTaxBundleRow[],
  taxGroups: readonly MnTaxGroupBundleRow[],
): void {
  // base.mn has no MN bundle row of its own; the tax groups declare the
  // country (their country_id is base.mn), so their codes are the evidence.
  const known: Readonly<Record<MnTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => 'base.' + (row.countryCode ?? '').toLowerCase())),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new MnBundleError(
        'unknown_template_default_target',
        'unknown_template_default_target: company.' +
          field +
          ' -> ' +
          value.model +
          ' ' +
          value.xmlid,
      );
    }
  }
}
