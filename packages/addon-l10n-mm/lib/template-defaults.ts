import {
  MM_ACCOUNTS,
  MM_TAX_GROUPS,
  MM_TAXES,
  type MmAccountBundleRow,
  type MmTaxBundleRow,
  type MmTaxGroupBundleRow,
  type MmTranslatedText,
} from './bundle';
import { MmLoadError } from './errors';

/**
 * Chart-template defaults of l10n_mm template_mm.py as pure data.
 *
 * The loader is the only writer: this module only exposes the mapping a
 * caller applies to res.company (the Company/CompanyAccount sidecars),
 * account.account and account.journal rows. Keys are the Prisma field names
 * of those rows; the Odoo source name is the snake_case form of the same
 * field except where the doc comment says otherwise.
 *
 * Odoo keys _get_mm_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type MmTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type MmTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: MmTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: MmTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type MmTemplateFieldValues = Readonly<Record<string, MmTemplateDefaultValue>>;

/**
 * The MM template defaults. `company` applies to the loaded company;
 * `accounts` and `journals` are keyed by their template xmlid (the journal
 * keys are the generic `bank`/`cash` journals, not MM bundle rows).
 */
export interface MmChartTemplateDefaults {
  /** `_get_mm_template_data` `code_digits`: account codes are padded to 4. */
  readonly codeDigits: string;
  /**
   * `_get_mm_res_company`. `deferredRevenueAccountId` and
   * `deferredExpenseAccountId` have no column anywhere in the pinned schema.
   */
  readonly company: MmTemplateFieldValues;
  /** `_get_mm_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, MmTemplateFieldValues>>;
  /** `_get_mm_account_journal`, keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, MmTemplateFieldValues>>;
}

const literal = (value: string | boolean): MmTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: MmTemplateRefModel, xmlid: string): MmTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_mm.py (58 lines) with its xmlid target. The
 * bundle arguments exist for the fail-closed check: with the shipped MM
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function mmChartTemplateDefaults(
  accounts: readonly MmAccountBundleRow[] = MM_ACCOUNTS,
  taxes: readonly MmTaxBundleRow[] = MM_TAXES,
  taxGroups: readonly MmTaxGroupBundleRow[] = MM_TAX_GROUPS,
): MmChartTemplateDefaults {
  const defaults: MmChartTemplateDefaults = {
    codeDigits: '4',
    company: {
      // _get_mm_res_company, template_mm.py:15-43.
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.mm'),
      bankAccountCodePrefix: literal('1030'),
      cashAccountCodePrefix: literal('1010'),
      transferAccountCodePrefix: literal('1050'),
      receivableAccountId: ref('account.account', 'l10n_mm_account_1105'),
      payableAccountId: ref('account.account', 'l10n_mm_account_2005'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_mm_account_1110'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_mm_account_7025'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_mm_account_8000'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_mm_account_1040'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_mm_account_7030'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_mm_account_8010'),
      accountSaleTaxId: ref('account.tax', 'l10n_mm_account_tax_sale_5_commercial_tax'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_mm_account_tax_purchase_5_commercial_tax'),
      incomeAccountId: ref('account.account', 'l10n_mm_account_4005'),
      expenseAccountId: ref('account.account', 'l10n_mm_account_6095'),
      transferAccountId: ref('account.account', 'l10n_mm_account_1050'),
      accountStockValuationId: ref('account.account', 'l10n_mm_account_1305'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_mm_account_7035'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_mm_account_8015'),
      deferredRevenueAccountId: ref('account.account', 'l10n_mm_account_2110'),
      deferredExpenseAccountId: ref('account.account', 'l10n_mm_account_1520'),
    },
    accounts: {
      // _get_mm_account_account, template_mm.py:51-58.
      l10n_mm_account_1305: {
        accountStockExpenseId: ref('account.account', 'l10n_mm_account_5000'),
        accountStockVariationId: ref('account.account', 'l10n_mm_account_5100'),
      },
    },
    journals: {
      // _get_mm_account_journal, template_mm.py:45-49.
      bank: { defaultAccountId: ref('account.account', 'l10n_mm_account_1030') },
    },
  };
  assertMmTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertMmTemplateTargets(
  defaults: MmChartTemplateDefaults,
  accounts: readonly MmAccountBundleRow[],
  taxes: readonly MmTaxBundleRow[],
  taxGroups: readonly MmTaxGroupBundleRow[],
): void {
  // base.mm has no MM bundle row of its own; the tax groups declare the MM
  // country (their country_id is base.mm), so their codes are the evidence.
  const known: Readonly<Record<MmTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    ),
  };
  const visit = (where: string, fields: MmTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new MmLoadError(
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
