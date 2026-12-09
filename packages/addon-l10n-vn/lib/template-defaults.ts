import {
  VN_ACCOUNTS,
  VN_TAX_GROUPS,
  VN_TAXES,
  type VnAccountBundleRow,
  type VnTaxBundleRow,
  type VnTaxGroupBundleRow,
  type VnTranslatedText,
} from './bundle';
import { VnLoadError } from './errors';

/**
 * Chart-template defaults of l10n_vn template_vn.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company (the Company/CompanyAccount sidecars),
 * account.account and account.journal rows. Keys are the Prisma field names of
 * those rows; the Odoo source name is the snake_case form of the same field
 * except where the doc comment says otherwise.
 *
 * Odoo keys _get_vn_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type VnTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type VnTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: VnTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: VnTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type VnTemplateFieldValues = Readonly<Record<string, VnTemplateDefaultValue>>;

/**
 * The VN template defaults. `company` applies to the loaded company, `accounts`
 * and `journals` are keyed by their account-module template xmlid (Odoo's
 * account.journal keys are the generic `bank` and `cash` journals, not VN
 * bundle rows).
 */
export interface VnChartTemplateDefaults {
  /** `_get_vn_template_data` `code_digits`: account codes are padded to 3. */
  readonly codeDigits: string;
  /**
   * `_get_vn_res_company`. `deferredExpenseAccountId` and
   * `deferredRevenueAccountId` have no column anywhere in the pinned schema;
   * `accountProductionWipAccountId` lives on the stock company sidecar
   * (CompanyStockAccount), not on CompanyAccount.
   */
  readonly company: VnTemplateFieldValues;
  /** `_get_vn_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, VnTemplateFieldValues>>;
  /** `_get_vn_account_journal`, keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, VnTemplateFieldValues>>;
}

const literal = (value: string | boolean): VnTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: VnTranslatedText): VnTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: VnTemplateRefModel, xmlid: string): VnTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_vn.py (65 lines) with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped VN bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function vnChartTemplateDefaults(
  accounts: readonly VnAccountBundleRow[] = VN_ACCOUNTS,
  taxes: readonly VnTaxBundleRow[] = VN_TAXES,
  taxGroups: readonly VnTaxGroupBundleRow[] = VN_TAX_GROUPS,
): VnChartTemplateDefaults {
  const defaults: VnChartTemplateDefaults = {
    codeDigits: '3',
    company: {
      displayInvoiceAmountTotalWords: literal(true),
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.vn'),
      bankAccountCodePrefix: literal('1121'),
      cashAccountCodePrefix: literal('1111'),
      transferAccountCodePrefix: literal('113'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'chart1311'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'chart515'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'chart635'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'chart635'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'chart515'),
      accountSaleTaxId: ref('account.tax', 'tax_sale_vat10'),
      accountPurchaseTaxId: ref('account.tax', 'tax_purchase_vat10'),
      transferAccountId: ref('account.account', 'chart1131'),
      expenseAccountId: ref('account.account', 'chart632'),
      incomeAccountId: ref('account.account', 'chart5111'),
      receivableAccountId: ref('account.account', 'chart1311'),
      payableAccountId: ref('account.account', 'chart3311'),
      deferredExpenseAccountId: ref('account.account', 'chart2421'),
      deferredRevenueAccountId: ref('account.account', 'chart33871'),
      accountProductionWipAccountId: ref('account.account', 'chart1541'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'chart711'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'chart811'),
      taxCalculationRoundingMethod: literal('round_per_line'),
      accountStockValuationId: ref('account.account', 'chart152'),
      accountJournalSuspenseAccountId: ref('account.account', 'chart1121'),
    },
    accounts: {
      chart152: { accountStockVariationId: ref('account.account', 'chart632') },
    },
    journals: {
      bank: { defaultAccountId: ref('account.account', 'chart112') },
      cash: {
        // vi.po leaves "Cash" untranslated, so only the en_US msgid is known.
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        defaultAccountId: ref('account.account', 'chart1111'),
      },
    },
  };
  assertVnTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertVnTemplateTargets(
  defaults: VnChartTemplateDefaults,
  accounts: readonly VnAccountBundleRow[],
  taxes: readonly VnTaxBundleRow[],
  taxGroups: readonly VnTaxGroupBundleRow[],
): void {
  // base.vn has no VN bundle row of its own; the tax groups declare the VN
  // country (their country_id is base.vn), so their codes are the evidence.
  const known: Readonly<Record<VnTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: VnTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new VnLoadError(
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
