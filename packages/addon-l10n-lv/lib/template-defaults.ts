import {
  LV_ACCOUNTS,
  LV_TAX_GROUPS,
  LV_TAXES,
  type LvAccountBundleRow,
  type LvTaxBundleRow,
  type LvTaxGroupBundleRow,
  type LvTranslatedText,
} from './bundle';
import { LvDataError } from './errors';

/**
 * Chart-template defaults of l10n_lv models/template_lv.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to the CompanyAccount sidecar (res.company fields), account
 * and tax rows. Keys are the Prisma field names of CompanyAccount; the Odoo
 * source name is the snake_case form of the same field.
 *
 * Odoo keys _get_lv_res_company by self.env.company.id
 * (template_lv.py:15-39); the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type LvTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type LvTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: LvTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: LvTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type LvTemplateFieldValues = Readonly<Record<string, LvTemplateDefaultValue>>;

/** The LV template defaults, keyed by Prisma field name. */
export interface LvChartTemplateDefaults {
  /** _get_lv_template_data code_digits: account codes are padded to 4. */
  readonly codeDigits: string;
  /** _get_lv_res_company. */
  readonly company: LvTemplateFieldValues;
}

const literal = (value: string | boolean): LvTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: LvTemplateRefModel, xmlid: string): LvTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_lv.py:9-39 with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped LV bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_target` instead of returning a dangling default.
 */
export function lvChartTemplateDefaults(
  accounts: readonly LvAccountBundleRow[] = LV_ACCOUNTS,
  taxes: readonly LvTaxBundleRow[] = LV_TAXES,
  taxGroups: readonly LvTaxGroupBundleRow[] = LV_TAX_GROUPS,
): LvChartTemplateDefaults {
  const defaults: LvChartTemplateDefaults = {
    codeDigits: '4',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.lv'),
      bankAccountCodePrefix: literal('2620'),
      cashAccountCodePrefix: literal('2610'),
      transferAccountCodePrefix: literal('2700'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'a2613'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'a8150'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'a8250'),
      accountJournalSuspenseAccountId: ref('account.account', 'a26291'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'a8299'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'a8199'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'a8199'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'a8299'),
      accountSaleTaxId: ref('account.tax', 'VAT_S_G_21_LV'),
      accountPurchaseTaxId: ref('account.tax', 'VAT_P_G_21_LV'),
      expenseAccountId: ref('account.account', 'a7550'),
      incomeAccountId: ref('account.account', 'a6110'),
      receivableAccountId: ref('account.account', 'a2310'),
      payableAccountId: ref('account.account', 'a5310'),
    },
  };
  assertLvTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

/**
 * Odoo's account-code normalization for code_digits 4
 * (chart_template.py:462 and :548-553): an active code is left-aligned and
 * zero-filled to four characters, so '57' becomes '5700'; a longer code is
 * unchanged, and an inactive account keeps its raw code.
 */
export function lvAccountCode(code: string, active = true): string {
  return active ? code.padEnd(4, '0') : code;
}

function assertLvTemplateTargets(
  defaults: LvChartTemplateDefaults,
  accounts: readonly LvAccountBundleRow[],
  taxes: readonly LvTaxBundleRow[],
  taxGroups: readonly LvTaxGroupBundleRow[],
): void {
  // base.lv has no bundle row of its own; the tax groups declare the LV
  // country (their country_id is base.lv), so their codes are the evidence.
  const known: Readonly<Record<LvTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new LvDataError(
        'unknown_template_target',
        `unknown_template_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
