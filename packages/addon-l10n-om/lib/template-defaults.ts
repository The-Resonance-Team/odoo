import {
  OM_ACCOUNTS,
  OM_TAX_GROUPS,
  type OmAccountBundleRow,
  type OmTaxGroupBundleRow,
} from './bundle';
import { OmBundleError } from './errors';

/**
 * Chart-template defaults of l10n_om template_om.py as pure data.
 *
 * This module is DB-free: it only exposes the mapping a caller applies to
 * res.company (the CompanyAccount sidecar), account.account and any other
 * target. Keys are the Prisma field names of those rows where a column exists;
 * the Odoo source name is the snake_case form of the same field except where
 * the doc comment says otherwise.
 *
 * Odoo keys _get_om_res_company by self.env.company.id
 * (template_om.py:14-39); the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type OmTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type OmTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | {
      readonly kind: 'ref';
      readonly model: OmTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type OmTemplateFieldValues = Readonly<Record<string, OmTemplateDefaultValue>>;

/**
 * The OM template defaults. `company` applies to the loaded company and
 * `accounts` is keyed by account xmlid; l10n_om declares no journal defaults.
 */
export interface OmChartTemplateDefaults {
  /** `_get_om_template_data` `code_digits`: account codes are 6 digits. */
  readonly codeDigits: string;
  /**
   * `_get_om_res_company` (template_om.py:14-39).
   * `deferredExpenseAccountId`, `deferredRevenueAccountId` and
   * `stockAccountProductionCostId` have no column in the pinned schema: the
   * first two name no res.company field in Odoo 20 at all, and the last is
   * mrp_account's field (mrp_account/models/res_company.py:8), not
   * stock_account's `accountProductionWipAccountId`.
   */
  readonly company: OmTemplateFieldValues;
  /** `_get_om_account_account` (template_om.py:41-48), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, OmTemplateFieldValues>>;
}

const literal = (value: string | boolean): OmTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: OmTemplateRefModel, xmlid: string): OmTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_om.py (48 lines) with its xmlid target. The
 * bundle arguments exist for the fail-closed check: with the shipped OM
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function omChartTemplateDefaults(
  accounts: readonly OmAccountBundleRow[] = OM_ACCOUNTS,
  taxGroups: readonly OmTaxGroupBundleRow[] = OM_TAX_GROUPS,
): OmChartTemplateDefaults {
  const defaults: OmChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      // _get_om_res_company, template_om.py:18-37
      accountFiscalCountryId: ref('res.country', 'base.om'),
      bankAccountCodePrefix: literal('1000'),
      cashAccountCodePrefix: literal('1009'),
      transferAccountCodePrefix: literal('1001'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'om_account_100202'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'om_account_400301'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'om_account_500903'),
      accountJournalSuspenseAccountId: ref('account.account', 'om_account_100102'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'om_account_501107'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'om_account_400304'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'om_account_400302'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'om_account_500909'),
      deferredExpenseAccountId: ref('account.account', 'om_account_100416'),
      deferredRevenueAccountId: ref('account.account', 'om_account_200401'),
      incomeAccountId: ref('account.account', 'om_account_400101'),
      expenseAccountId: ref('account.account', 'om_account_500101'),
      receivableAccountId: ref('account.account', 'om_account_100201'),
      payableAccountId: ref('account.account', 'om_account_200101'),
      accountStockValuationId: ref('account.account', 'om_account_100502'),
      stockAccountProductionCostId: ref('account.account', 'om_account_100505'),
    },
    accounts: {
      // _get_om_account_account, template_om.py:44-47
      om_account_100502: {
        accountStockExpenseId: ref('account.account', 'om_account_500907'),
        accountStockVariationId: ref('account.account', 'om_account_500905'),
      },
    },
  };
  assertOmTemplateTargets(defaults, accounts, taxGroups);
  return defaults;
}

function assertOmTemplateTargets(
  defaults: OmChartTemplateDefaults,
  accounts: readonly OmAccountBundleRow[],
  taxGroups: readonly OmTaxGroupBundleRow[],
): void {
  // base.om has no OM bundle row of its own; the tax groups declare the OM
  // country (their country_id is base.om), so their codes are the evidence.
  const known: Readonly<Record<OmTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: OmTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new OmBundleError(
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
}
