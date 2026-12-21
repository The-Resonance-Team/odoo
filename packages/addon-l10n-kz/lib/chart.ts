import {
  KZ_ACCOUNTS,
  KZ_TAX_GROUPS,
  KZ_TAXES,
  type KzAccountBundleRow,
  type KzTaxBundleRow,
  type KzTaxGroupBundleRow,
  type KzTranslatedText,
} from './bundle';
import { KzTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_kz template_kz.py as pure data.
 *
 * template_kz.py:9-13 _get_kz_template_data, :15-36 _get_kz_res_company and
 * :38-47 _get_kz_account_journal. The company mapping targets the company
 * being loaded (Odoo keys it by self.env.company.id), so the id is the
 * caller's. There is no account.account section: the source defines no
 * _get_kz_account_account.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type KzTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

export type KzTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: KzTranslatedText }
  | { readonly kind: 'ref'; readonly model: KzTemplateRefModel; readonly xmlid: string };

export type KzTemplateFieldValues = Readonly<Record<string, KzTemplateDefaultValue>>;

export interface KzChartTemplateDefaults {
  /** code_digits: account codes are padded to 4 (template_kz.py:12). */
  readonly codeDigits: string;
  /** _get_kz_res_company, keyed by the target row's field name. */
  readonly company: KzTemplateFieldValues;
  /** _get_kz_account_journal, keyed by Odoo's generic journal xmlid. */
  readonly journals: Readonly<Record<string, KzTemplateFieldValues>>;
}

const literal = (value: string | boolean): KzTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: KzTranslatedText): KzTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: KzTemplateRefModel, xmlid: string): KzTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_kz.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped KZ bundle every target
 * resolves, and a bundle missing one throws a typed
 * unknown_template_default_target instead of returning a dangling default.
 */
export function kzChartTemplateDefaults(
  accounts: readonly KzAccountBundleRow[] = KZ_ACCOUNTS,
  taxes: readonly KzTaxBundleRow[] = KZ_TAXES,
  taxGroups: readonly KzTaxGroupBundleRow[] = KZ_TAX_GROUPS,
): KzChartTemplateDefaults {
  const defaults: KzChartTemplateDefaults = {
    codeDigits: '4',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.kz'),
      bankAccountCodePrefix: literal('103'),
      cashAccountCodePrefix: literal('101'),
      transferAccountCodePrefix: literal('102'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'kz6250'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'kz7430'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'kz7481'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'kz6291'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'kz6210'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'kz7410'),
      accountSaleTaxId: ref('account.tax', 'l10n_kz_tax_vat_12_sale'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_kz_tax_vat_12_purchase'),
      incomeAccountId: ref('account.account', 'kz6010'),
      expenseAccountId: ref('account.account', 'kz7010'),
      receivableAccountId: ref('account.account', 'kz1210'),
      payableAccountId: ref('account.account', 'kz3310'),
    },
    journals: {
      cash: {
        // i18n/ru.po:39-40 translates the English source "Cash".
        name: text({ en_US: 'Cash', ru: 'Денежные средства' }),
        type: literal('cash'),
        defaultAccountId: ref('account.account', 'kz1010'),
      },
      bank: { defaultAccountId: ref('account.account', 'kz1030') },
    },
  };
  assertKzTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

/**
 * Account code normalization for the KZ chart: code_digits '4'
 * (template_kz.py:12) applied the way account.chart.template pads codes,
 * f'{code:<0{code_digits}}' (addons/account/models/chart_template.py:462,
 * :548-553). Inactive accounts keep their raw code (:462).
 */
export function kzAccountCode(code: string, active = true): string {
  return active ? code.padEnd(4, '0') : code;
}

function assertKzTemplateTargets(
  defaults: KzChartTemplateDefaults,
  accounts: readonly KzAccountBundleRow[],
  taxes: readonly KzTaxBundleRow[],
  taxGroups: readonly KzTaxGroupBundleRow[],
): void {
  // base.kz has no KZ bundle row of its own; the tax groups declare the KZ
  // country (their country_id is base.kz), so their codes are the evidence.
  const known: Readonly<Record<KzTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    ),
  };
  const visit = (where: string, fields: KzTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new KzTemplateError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.journals)) {
    visit(`journal.${xmlid}`, fields);
  }
}
