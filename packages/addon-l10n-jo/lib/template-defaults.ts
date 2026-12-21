import {
  JO_ACCOUNTS,
  JO_TAX_GROUPS,
  type JoAccountBundleRow,
  type JoTaxGroupBundleRow,
  type JoTranslatedText,
} from './bundle';

/**
 * Chart-template defaults of l10n_jo template_jo_standard.py as pure data.
 *
 * The mapping targets rows a caller applies; nothing here writes. Keys are the
 * Prisma field names of those rows (the Odoo source name is the snake_case
 * form of the same field). The company fields live on CompanyAccount except
 * `stockAccountProductionCostId`, which lives on CompanyMrpAccount. Odoo keys
 * `_get_jo_standard_res_company` by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 *
 * Source: odoo-old @67611077d3ee
 * addons/l10n_jo/models/template_jo_standard.py:9-59.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type JoTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type JoTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: JoTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: JoTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type JoTemplateFieldValues = Readonly<Record<string, JoTemplateDefaultValue>>;

/**
 * The JO template defaults. `company` applies to the loaded company,
 * `accounts` and `journals` are keyed by their Odoo template xmlid.
 */
export interface JoChartTemplateDefaults {
  /** `_get_jo_standard_template_data` `code_digits`: account codes have 6 digits. */
  readonly codeDigits: string;
  /**
   * `_get_jo_standard_res_company` (template_jo_standard.py:15-40).
   * `deferredExpenseAccountId` and `deferredRevenueAccountId` have no column
   * anywhere in the pinned schema; they are kept so the gap stays visible.
   */
  readonly company: JoTemplateFieldValues;
  /** `_get_jo_standard_account_account` (template_jo_standard.py:52-59). */
  readonly accounts: Readonly<Record<string, JoTemplateFieldValues>>;
  /** `_get_jo_standard_account_journal` (template_jo_standard.py:42-50). */
  readonly journals: Readonly<Record<string, JoTemplateFieldValues>>;
}

const literal = (value: string | boolean): JoTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: JoTranslatedText): JoTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: JoTemplateRefModel, xmlid: string): JoTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const account = (xmlid: string): JoTemplateDefaultValue => ref('account.account', xmlid);

/**
 * Every default of template_jo_standard.py:9-59 with its target. The bundle
 * arguments exist for the fail-closed check: with the shipped JO bundle every
 * target resolves, and a bundle missing one throws instead of returning a
 * dangling default.
 */
export function joChartTemplateDefaults(
  accounts: readonly JoAccountBundleRow[] = JO_ACCOUNTS,
  taxGroups: readonly JoTaxGroupBundleRow[] = JO_TAX_GROUPS,
): JoChartTemplateDefaults {
  const defaults: JoChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.jo'),
      bankAccountCodePrefix: literal('1000'),
      cashAccountCodePrefix: literal('1009'),
      transferAccountCodePrefix: literal('1001'),
      accountDefaultPosReceivableAccountId: account('jo_account_100202'),
      incomeCurrencyExchangeAccountId: account('jo_account_400301'),
      expenseCurrencyExchangeAccountId: account('jo_account_500903'),
      accountJournalSuspenseAccountId: account('jo_account_100102'),
      accountJournalEarlyPayDiscountLossAccountId: account('jo_account_501107'),
      accountJournalEarlyPayDiscountGainAccountId: account('jo_account_400304'),
      defaultCashDifferenceIncomeAccountId: account('jo_account_400302'),
      defaultCashDifferenceExpenseAccountId: account('jo_account_500909'),
      deferredExpenseAccountId: account('jo_account_100416'),
      deferredRevenueAccountId: account('jo_account_200401'),
      expenseAccountId: account('jo_account_500101'),
      incomeAccountId: account('jo_account_400101'),
      receivableAccountId: account('jo_account_100201'),
      payableAccountId: account('jo_account_200101'),
      accountStockValuationId: account('jo_account_100502'),
      stockAccountProductionCostId: account('jo_account_100505'),
    },
    accounts: {
      jo_account_100502: {
        accountStockExpenseId: account('jo_account_500907'),
        accountStockVariationId: account('jo_account_500905'),
      },
    },
    journals: {
      cash: {
        // _("Cash"); i18n/ar.po:96-97 translates it to نقدي.
        name: text({ en_US: 'Cash', ar_001: 'نقدي' }),
        type: literal('cash'),
        showOnDashboard: literal(true),
      },
    },
  };
  assertJoTemplateTargets(defaults, accounts, taxGroups);
  return defaults;
}

function assertJoTemplateTargets(
  defaults: JoChartTemplateDefaults,
  accounts: readonly JoAccountBundleRow[],
  taxGroups: readonly JoTaxGroupBundleRow[],
): void {
  // base.jo has no JO bundle row of its own; the tax groups declare the JO
  // country (their country_id is base.jo), so their codes are the evidence.
  const known: Readonly<Record<JoTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: JoTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new Error(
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
