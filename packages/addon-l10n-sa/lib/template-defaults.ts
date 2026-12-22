import { SA_CHART_DATA, type SaChartData, type SaTranslatedText } from './chart-data';
import { SaError } from './errors';

/**
 * Chart-template defaults of l10n_sa template_sa.py as pure data.
 *
 * The defaults are the mapping a caller applies to res.company (CompanyAccount
 * and Company sidecars), account.account and account.journal rows. Keys are the
 * Prisma field names of those rows; the Odoo source name is the snake_case form
 * of the same field except where a doc comment says otherwise.
 *
 * template_sa.py:10-13 _get_sa_template_data: code_digits '6'.
 * template_sa.py:16-44 _get_sa_res_company.
 * template_sa.py:47-74 _get_sa_account_journal.
 * template_sa.py:77-89 _get_sa_account_account.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type SaTemplateRefModel =
  | 'account.account'
  | 'account.tax'
  | 'res.country'
  | 'report.paperformat';

/** One value of a chart-template default. */
export type SaTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean | number }
  | { readonly kind: 'text'; readonly value: SaTranslatedText }
  | { readonly kind: 'ref'; readonly model: SaTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type SaTemplateFieldValues = Readonly<Record<string, SaTemplateDefaultValue>>;

/**
 * The SA template defaults. `company` applies to the loaded company, `accounts`
 * are keyed by account xmlid, and `journals` by journal xmlid (Odoo's journal
 * keys are the generic `bank` plus three SA-specific general journals).
 */
export interface SaChartTemplateDefaults {
  /** `_get_sa_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  readonly company: SaTemplateFieldValues;
  readonly accounts: Readonly<Record<string, SaTemplateFieldValues>>;
  readonly journals: Readonly<Record<string, SaTemplateFieldValues>>;
  /**
   * Dotted paths of source defaults whose field has no column in the pinned
   * schema: CompanyAccount has no deferred expense/revenue account, and
   * AccountAccount has no asset depreciation/expense account.
   */
  readonly schemaGaps: readonly string[];
}

const literal = (value: string | boolean | number): SaTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: SaTranslatedText): SaTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: SaTemplateRefModel, xmlid: string): SaTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const ACCOUNT_DEPRECIATION_DEFAULTS: Readonly<Record<string, SaTemplateFieldValues>> = {
  // template_sa.py:79-86: each fixed-asset account depreciates into itself and
  // expenses into a matching depreciation account.
  sa_account_100105: {
    assetDepreciationAccountId: ref('account.account', 'sa_account_100105'),
    assetExpenseAccountId: ref('account.account', 'sa_account_401002'),
  },
  sa_account_100106: {
    assetDepreciationAccountId: ref('account.account', 'sa_account_100106'),
    assetExpenseAccountId: ref('account.account', 'sa_account_401003'),
  },
  sa_account_100107: {
    assetDepreciationAccountId: ref('account.account', 'sa_account_100107'),
    assetExpenseAccountId: ref('account.account', 'sa_account_401004'),
  },
  sa_account_100108: {
    assetDepreciationAccountId: ref('account.account', 'sa_account_100108'),
    assetExpenseAccountId: ref('account.account', 'sa_account_401006'),
  },
  sa_account_100109: {
    assetDepreciationAccountId: ref('account.account', 'sa_account_100109'),
    assetExpenseAccountId: ref('account.account', 'sa_account_401001'),
  },
  sa_account_100110: {
    assetDepreciationAccountId: ref('account.account', 'sa_account_100110'),
    assetExpenseAccountId: ref('account.account', 'sa_account_401007'),
  },
  sa_account_100111: {
    assetDepreciationAccountId: ref('account.account', 'sa_account_100111'),
    assetExpenseAccountId: ref('account.account', 'sa_account_401008'),
  },
  sa_account_100112: {
    assetDepreciationAccountId: ref('account.account', 'sa_account_100112'),
    assetExpenseAccountId: ref('account.account', 'sa_account_401005'),
  },
  // template_sa.py:87-89.
  sa_account_131100: {
    accountStockVariationId: ref('account.account', 'sa_account_400001'),
  },
};

/**
 * Every default of template_sa.py (90 lines) with its xmlid target. The chart
 * argument exists for the fail-closed check: with the shipped SA bundle every
 * target resolves, and a chart missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function saChartTemplateDefaults(
  chart: SaChartData = SA_CHART_DATA,
): SaChartTemplateDefaults {
  const defaults: Omit<SaChartTemplateDefaults, 'schemaGaps'> = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.sa'),
      taxCalculationRoundingMethod: literal('round_globally'),
      bankAccountCodePrefix: literal('160'),
      cashAccountCodePrefix: literal('105'),
      transferAccountId: ref('account.account', 'sa_account_170101'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'sa_account_102012'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'sa_account_500011'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'sa_account_400053'),
      accountJournalSuspenseAccountId: ref('account.account', 'sa_account_160103'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'sa_account_430800'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'sa_account_510500'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'sa_account_999001'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'sa_account_999002'),
      accountSaleTaxId: ref('account.tax', 'sa_sales_tax_15'),
      accountPurchaseTaxId: ref('account.tax', 'sa_purchase_tax_15'),
      expenseAccountId: ref('account.account', 'sa_account_400001'),
      incomeAccountId: ref('account.account', 'sa_account_500001'),
      receivableAccountId: ref('account.account', 'sa_account_102011'),
      payableAccountId: ref('account.account', 'sa_account_201002'),
      deferredExpenseAccountId: ref('account.account', 'sa_account_104020'),
      deferredRevenueAccountId: ref('account.account', 'sa_account_201018'),
      accountCashBasisBaseAccountId: ref('account.account', 'sa_account_201030'),
      accountStockValuationId: ref('account.account', 'sa_account_131100'),
      paperformatId: ref('report.paperformat', 'l10n_sa.paperformat_l10n_sa_a4'),
    },
    accounts: ACCOUNT_DEPRECIATION_DEFAULTS,
    journals: {
      tax_adjustment: {
        name: text({ en_US: 'Tax Adjustments' }),
        code: literal('TA'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(10),
      },
      ifrs16: {
        name: text({ en_US: 'IFRS 16 Right of Use Asset' }),
        code: literal('IFRS'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(11),
      },
      zakat: {
        name: text({ en_US: 'Zakat' }),
        code: literal('ZAKAT'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(11),
      },
      bank: {
        defaultAccountId: ref('account.account', 'sa_account_160100'),
      },
    },
  };
  assertSaTemplateTargets(defaults, chart);
  return { ...defaults, schemaGaps: saTemplateSchemaGaps(defaults) };
}

/** Dotted paths of the shipped defaults that the pinned schema cannot store. */
export function saTemplateSchemaGaps(
  defaults: Omit<SaChartTemplateDefaults, 'schemaGaps'>,
): readonly string[] {
  const gaps: string[] = ['company.deferredExpenseAccountId', 'company.deferredRevenueAccountId'];
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    for (const field of ['assetDepreciationAccountId', 'assetExpenseAccountId']) {
      if (field in fields) gaps.push(`account.${xmlid}.${field}`);
    }
  }
  return gaps;
}

function assertSaTemplateTargets(
  defaults: Omit<SaChartTemplateDefaults, 'schemaGaps'>,
  chart: SaChartData,
): void {
  const known: Readonly<Record<SaTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(chart.accounts.map((row) => row.xmlid)),
    'account.tax': new Set(chart.taxes.map((row) => row.xmlid)),
    'res.country': new Set(chart.countries.map((row) => row.xmlid)),
    'report.paperformat': new Set(chart.paperformats.map((row) => row.xmlid)),
  };
  const visit = (where: string, fields: SaTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new SaError(
          'user',
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts))
    visit(`account.${xmlid}`, fields);
  for (const [xmlid, fields] of Object.entries(defaults.journals))
    visit(`journal.${xmlid}`, fields);
}
