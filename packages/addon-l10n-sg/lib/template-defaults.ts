import {
  SG_ACCOUNTS,
  SG_TAX_GROUPS,
  SG_TAXES,
  type SgAccountBundleRow,
  type SgTaxBundleRow,
  type SgTaxGroupBundleRow,
  type SgTranslatedText,
} from './bundle';
import { SgError } from './errors';

/**
 * Chart-template defaults of l10n_sg template_sg.py as pure data.
 *
 * This module only exposes the mapping a caller applies to res.company (the
 * Company/CompanyAccount sidecars), account.account and account.journal
 * rows. Keys are the Prisma field names of those rows; the Odoo source name is
 * the snake_case form of the same field.
 *
 * Odoo keys _get_sg_res_company by self.env.company.id
 * (template_sg.py:15-41); the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type SgTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type SgTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: SgTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: SgTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type SgTemplateFieldValues = Readonly<Record<string, SgTemplateDefaultValue>>;

/**
 * The SG template defaults. `company` applies to the loaded company,
 * `accounts` and `journals` are keyed by their account-module template xmlid.
 */
export interface SgChartTemplateDefaults {
  /** `_get_sg_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_sg_res_company` (template_sg.py:15-41). */
  readonly company: SgTemplateFieldValues;
  /** `_get_sg_account_account` (template_sg.py:60-75), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, SgTemplateFieldValues>>;
  /** `_get_sg_account_journal` (template_sg.py:52-58), keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, SgTemplateFieldValues>>;
}

const literal = (value: string | boolean): SgTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: SgTemplateRefModel, xmlid: string): SgTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * `_get_account_parent_xmlid` for the SG template (template_sg.py:43-50): the
 * bank, cash and transfer prefixes hang under the 210000 parent; undefined
 * means the base implementation decides.
 */
export function sgAccountParentXmlid(codePrefix: string): string | undefined {
  return SG_ACCOUNT_PARENT_XMLIDS[codePrefix];
}

export const SG_ACCOUNT_PARENT_XMLIDS: Readonly<Record<string, string>> = {
  '2101': 'l10n_sg_210000',
  '2103': 'l10n_sg_210000',
  '2108': 'l10n_sg_210000',
};

/**
 * Every default of template_sg.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped SG bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function sgChartTemplateDefaults(
  accounts: readonly SgAccountBundleRow[] = SG_ACCOUNTS,
  taxes: readonly SgTaxBundleRow[] = SG_TAXES,
  taxGroups: readonly SgTaxGroupBundleRow[] = SG_TAX_GROUPS,
): SgChartTemplateDefaults {
  const defaults: SgChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.sg'),
      bankAccountCodePrefix: literal('2101'),
      cashAccountCodePrefix: literal('2103'),
      transferAccountCodePrefix: literal('2108'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_sg_220200'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_sg_520400'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_sg_660500'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_sg_210500'),
      transferAccountId: ref('account.account', 'l10n_sg_210800'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_sg_660900'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_sg_521100'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_sg_999001'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_sg_999002'),
      accountSaleTaxId: ref('account.tax', 'sg_sale_tax_sr_9'),
      accountPurchaseTaxId: ref('account.tax', 'sg_purchase_tax_tx8_9'),
      expenseAccountId: ref('account.account', 'l10n_sg_610500'),
      incomeAccountId: ref('account.account', 'l10n_sg_510000'),
      receivableAccountId: ref('account.account', 'l10n_sg_220100'),
      payableAccountId: ref('account.account', 'l10n_sg_430100'),
      accountStockValuationId: ref('account.account', 'l10n_sg_240400'),
    },
    accounts: {
      l10n_sg_240400: { accountStockVariationId: ref('account.account', 'l10n_sg_611200') },
      l10n_sg_110200: {
        assetDepreciationAccountId: ref('account.account', 'l10n_sg_110210'),
        assetExpenseAccountId: ref('account.account', 'l10n_sg_700100'),
      },
      l10n_sg_110300: {
        assetDepreciationAccountId: ref('account.account', 'l10n_sg_110310'),
        assetExpenseAccountId: ref('account.account', 'l10n_sg_700200'),
      },
      l10n_sg_110400: {
        assetDepreciationAccountId: ref('account.account', 'l10n_sg_110410'),
        assetExpenseAccountId: ref('account.account', 'l10n_sg_700300'),
      },
      l10n_sg_110500: {
        assetDepreciationAccountId: ref('account.account', 'l10n_sg_110510'),
        assetExpenseAccountId: ref('account.account', 'l10n_sg_700400'),
      },
      l10n_sg_110600: {
        assetDepreciationAccountId: ref('account.account', 'l10n_sg_110610'),
        assetExpenseAccountId: ref('account.account', 'l10n_sg_700500'),
      },
      l10n_sg_110700: {
        assetDepreciationAccountId: ref('account.account', 'l10n_sg_110710'),
        assetExpenseAccountId: ref('account.account', 'l10n_sg_700600'),
      },
      l10n_sg_110800: {
        assetDepreciationAccountId: ref('account.account', 'l10n_sg_110810'),
        assetExpenseAccountId: ref('account.account', 'l10n_sg_700700'),
      },
      l10n_sg_120100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_sg_120200'),
        assetExpenseAccountId: ref('account.account', 'l10n_sg_700800'),
      },
      l10n_sg_120300: {
        assetDepreciationAccountId: ref('account.account', 'l10n_sg_120400'),
        assetExpenseAccountId: ref('account.account', 'l10n_sg_700900'),
      },
    },
    journals: {
      bank: { defaultAccountId: ref('account.account', 'l10n_sg_210100') },
    },
  };
  assertSgTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertSgTemplateTargets(
  defaults: SgChartTemplateDefaults,
  accounts: readonly SgAccountBundleRow[],
  taxes: readonly SgTaxBundleRow[],
  taxGroups: readonly SgTaxGroupBundleRow[],
): void {
  // base.sg has no SG bundle row of its own; the tax groups declare the SG
  // country (their country_id is base.sg), so their codes are the evidence.
  const known: Readonly<Record<SgTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: SgTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new SgError(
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
