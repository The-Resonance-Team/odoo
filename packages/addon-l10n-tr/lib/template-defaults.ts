import {
  TR_ACCOUNTS,
  TR_TAXES,
  TR_TAX_GROUPS,
  type TrAccountBundleRow,
  type TrTaxBundleRow,
  type TrTaxGroupBundleRow,
  type TrTranslatedText,
} from './bundle';
import { TrError } from './errors';

/**
 * Chart-template defaults of l10n_tr template_tr.py as pure data.
 *
 * The mapping targets res.company (the Company/CompanyAccount sidecars),
 * account.account and account.journal rows. Keys are the Prisma field names of
 * those rows; the Odoo source name is the snake_case form of the same field.
 * Odoo keys _get_tr_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 *
 * Source: odoo-old/addons/l10n_tr/models/template_tr.py.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type TrTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type TrTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: TrTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: TrTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type TrTemplateFieldValues = Readonly<Record<string, TrTemplateDefaultValue>>;

export interface TrChartTemplateDefaults {
  /** _get_tr_template_data (template_tr.py:9-13): account codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_tr_res_company (template_tr.py:15-38). */
  readonly company: TrTemplateFieldValues;
  /** _get_tr_account_account (template_tr.py:50-57), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, TrTemplateFieldValues>>;
  /** _get_tr_account_journal (template_tr.py:40-48), keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, TrTemplateFieldValues>>;
}

const literal = (value: string | boolean): TrTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: TrTranslatedText): TrTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: TrTemplateRefModel, xmlid: string): TrTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_tr.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped TR bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function trChartTemplateDefaults(
  accounts: readonly TrAccountBundleRow[] = TR_ACCOUNTS,
  taxes: readonly TrTaxBundleRow[] = TR_TAXES,
  taxGroups: readonly TrTaxGroupBundleRow[] = TR_TAX_GROUPS,
): TrChartTemplateDefaults {
  const defaults: TrChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      // _get_tr_res_company, template_tr.py:19-36
      accountFiscalCountryId: ref('res.country', 'base.tr'),
      bankAccountCodePrefix: literal('102'),
      cashAccountCodePrefix: literal('100'),
      transferAccountCodePrefix: literal('103'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'tr123'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'tr646'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'tr656'),
      accountJournalSuspenseAccountId: ref('account.account', 'tr102999'),
      accountSaleTaxId: ref('account.tax', 'tr_s_20'),
      accountPurchaseTaxId: ref('account.tax', 'tr_p_20'),
      // No CompanyAccount column exists for these two in pkg-db today; the
      // Odoo default is kept here so a loader can decide, not silently drop it.
      deferredExpenseAccountId: ref('account.account', 'tr180'),
      deferredRevenueAccountId: ref('account.account', 'tr380'),
      expenseAccountId: ref('account.account', 'tr150'),
      incomeAccountId: ref('account.account', 'tr600'),
      receivableAccountId: ref('account.account', 'tr120'),
      payableAccountId: ref('account.account', 'tr320'),
      taxCalculationRoundingMethod: literal('round_per_line'),
      accountStockValuationId: ref('account.account', 'tr150'),
    },
    accounts: {
      // _get_tr_account_account, template_tr.py:52-56
      tr150: {
        accountStockExpenseId: ref('account.account', 'tr710'),
        accountStockVariationId: ref('account.account', 'tr713'),
      },
    },
    journals: {
      // _get_tr_account_journal, template_tr.py:42-47. 'cash' is the generic
      // account-module journal, not a TR bundle record.
      cash: {
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        showOnDashboard: literal(true),
      },
    },
  };
  assertTrTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertTrTemplateTargets(
  defaults: TrChartTemplateDefaults,
  accounts: readonly TrAccountBundleRow[],
  taxes: readonly TrTaxBundleRow[],
  taxGroups: readonly TrTaxGroupBundleRow[],
): void {
  // base.tr has no TR bundle row of its own; the tax groups declare the TR
  // country (their country_id is base.tr), so their codes are the evidence.
  const known: Readonly<Record<TrTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${(row.countryCode ?? '').toLowerCase()}`)),
  };
  const visit = (where: string, fields: TrTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new TrError(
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
  for (const [xmlid, fields] of Object.entries(defaults.journals)) {
    visit(`journal.${xmlid}`, fields);
  }
}
