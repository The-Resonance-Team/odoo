import {
  AE_ACCOUNTS,
  AE_TAXES,
  type AeAccountBundleRow,
  type AeTaxBundleRow,
  type AeTranslatedText,
} from './bundle';
import { aeEmirate } from './emirates';
import { AeTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_ae template_ae.py as pure data.
 *
 * The mapping is what the chart loader applies to the company, the account
 * records and the journals; keys are the Prisma field names of those rows
 * (the Odoo source name is the snake_case form). Odoo keys
 * _get_ae_res_company by self.env.company.id; the mapping targets the company
 * being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type AeTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type AeTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean | number }
  | { readonly kind: 'text'; readonly value: AeTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: AeTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type AeTemplateFieldValues = Readonly<Record<string, AeTemplateDefaultValue>>;

/**
 * The AE template defaults. `company` applies to the loaded company;
 * `accounts` and `fiscalPositions` are keyed by xmlid and `journals` by the
 * account-module template key (`bank`, `tax_adjustment`, `ifrs16`).
 */
export interface AeChartTemplateDefaults {
  /** `_get_ae_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_ae_res_company`; the default sale tax follows the company state. */
  readonly company: AeTemplateFieldValues;
  /** `_get_ae_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, AeTemplateFieldValues>>;
  /** `_get_ae_account_journal`, keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, AeTemplateFieldValues>>;
  /**
   * `_get_ae_account_fiscal_position`: the selected emirate's position only,
   * with sequence 1.
   */
  readonly fiscalPositions: Readonly<Record<string, AeTemplateFieldValues>>;
}

const literal = (value: string | boolean | number): AeTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: AeTranslatedText): AeTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: AeTemplateRefModel, xmlid: string): AeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_ae.py (102 lines), with the emirate chosen from
 * `stateCode` exactly like `self.env.company.state_id.code`
 * (template_ae.py:25 and :81; null/unknown selects Dubai). The bundle
 * arguments exist for the fail-closed check: with the shipped AE bundle every
 * account and tax target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function aeChartTemplateDefaults(
  stateCode: string | null = null,
  accounts: readonly AeAccountBundleRow[] = AE_ACCOUNTS,
  taxes: readonly AeTaxBundleRow[] = AE_TAXES,
): AeChartTemplateDefaults {
  const emirate = aeEmirate(stateCode);
  const defaults: AeChartTemplateDefaults = {
    // _get_ae_template_data, template_ae.py:9-13
    codeDigits: '6',
    company: {
      // _get_ae_res_company, template_ae.py:15-46
      accountFiscalCountryId: ref('res.country', 'base.ae'),
      bankAccountCodePrefix: literal('1601'),
      cashAccountCodePrefix: literal('105'),
      transferAccountCodePrefix: literal('1701'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'uae_account_150200'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'uae_account_510200'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'uae_account_430700'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'uae_account_430800'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'uae_account_510500'),
      accountSaleTaxId: ref('account.tax', emirate.saleTaxXmlid),
      accountPurchaseTaxId: ref('account.tax', 'uae_purchase_tax_5'),
      expenseAccountId: ref('account.account', 'uae_account_400100'),
      incomeAccountId: ref('account.account', 'uae_account_500100'),
      receivableAccountId: ref('account.account', 'uae_account_150100'),
      payableAccountId: ref('account.account', 'uae_account_230100'),
      taxCalculationRoundingMethod: literal('round_per_line'),
      accountStockValuationId: ref('account.account', 'uae_account_120100'),
    },
    accounts: {
      // _get_ae_account_account, template_ae.py:88-102 (source order kept)
      uae_account_110800: {
        assetDepreciationAccountId: ref('account.account', 'uae_account_110800'),
        assetExpenseAccountId: ref('account.account', 'uae_account_424100'),
      },
      uae_account_111000: {
        assetDepreciationAccountId: ref('account.account', 'uae_account_111000'),
        assetExpenseAccountId: ref('account.account', 'uae_account_424200'),
      },
      uae_account_111200: {
        assetDepreciationAccountId: ref('account.account', 'uae_account_111200'),
        assetExpenseAccountId: ref('account.account', 'uae_account_424300'),
      },
      uae_account_110200: {
        assetDepreciationAccountId: ref('account.account', 'uae_account_110200'),
        assetExpenseAccountId: ref('account.account', 'uae_account_424400'),
      },
      uae_account_110300: {
        assetDepreciationAccountId: ref('account.account', 'uae_account_110300'),
        assetExpenseAccountId: ref('account.account', 'uae_account_424500'),
      },
      uae_account_110400: {
        assetDepreciationAccountId: ref('account.account', 'uae_account_110400'),
        assetExpenseAccountId: ref('account.account', 'uae_account_424600'),
      },
      uae_account_111600: {
        assetDepreciationAccountId: ref('account.account', 'uae_account_111600'),
        assetExpenseAccountId: ref('account.account', 'uae_account_424700'),
      },
      uae_account_110500: {
        assetDepreciationAccountId: ref('account.account', 'uae_account_110500'),
        assetExpenseAccountId: ref('account.account', 'uae_account_424800'),
      },
      uae_account_120100: {
        accountStockVariationId: ref('account.account', 'uae_account_400100'),
      },
    },
    journals: {
      // _get_ae_account_journal, template_ae.py:48-69
      tax_adjustment: {
        name: text({ en_US: 'Tax Adjustments' }),
        code: literal('TA'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(10),
      },
      ifrs16: {
        name: text({ en_US: 'IFRS 16' }),
        code: literal('IFRS'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(11),
      },
      bank: {
        defaultAccountId: ref('account.account', 'uae_account_160100'),
      },
    },
    fiscalPositions: {
      // _get_ae_account_fiscal_position, template_ae.py:71-86
      [emirate.fiscalPositionXmlid]: { sequence: literal(1) },
    },
  };
  assertAeTemplateTargets(defaults, accounts, taxes);
  return defaults;
}

function assertAeTemplateTargets(
  defaults: AeChartTemplateDefaults,
  accounts: readonly AeAccountBundleRow[],
  taxes: readonly AeTaxBundleRow[],
): void {
  const known: Readonly<Record<Exclude<AeTemplateRefModel, 'res.country'>, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
  };
  const visit = (where: string, fields: AeTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref' || value.model === 'res.country') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new AeTemplateError(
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
  for (const [xmlid, fields] of Object.entries(defaults.fiscalPositions)) {
    visit(`fiscal_position.${xmlid}`, fields);
  }
}
