import {
  GT_ACCOUNTS,
  GT_TAX_GROUPS,
  GT_TAXES,
  type GtAccountBundleRow,
  type GtTaxBundleRow,
  type GtTaxGroupBundleRow,
} from './bundle';
import { GtError } from './errors';

/**
 * Chart-template defaults of l10n_gt template_gt.py as pure data.
 *
 * No loader is ported: this module only exposes the mapping a caller applies
 * to res.company, account.account rows (and their sidecars). Keys are the
 * Prisma field names; the Odoo source name is the snake_case form of the same
 * field. Odoo keys `_get_gt_res_company` by self.env.company.id, so the
 * mapping targets whichever company the caller is loading.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type GtTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type GtTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | {
      readonly kind: 'ref';
      readonly model: GtTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type GtTemplateFieldValues = Readonly<Record<string, GtTemplateDefaultValue>>;

/** The GT template defaults, from template_gt.py:9-58. */
export interface GtChartTemplateDefaults {
  /** `_get_gt_template_data` code_digits (:9-13): account codes are 9 digits. */
  readonly codeDigits: string;
  /**
   * `_get_gt_res_company` (:15-41). Schema locations differ from Odoo's
   * res.company: most fields are on the CompanyAccount sidecar,
   * downpaymentAccountId on CompanySale, accountProductionWipAccountId and
   * accountProductionWipOverheadAccountId on CompanyStockAccount, and
   * deferredExpenseAccountId / deferredRevenueAccountId have no column
   * anywhere in the pinned schema.
   */
  readonly company: GtTemplateFieldValues;
  /**
   * `_get_gt_account_account` (:43-58), keyed by account xmlid.
   * assetDepreciationAccountId and assetExpenseAccountId have no column in
   * the pinned schema; accountStockExpenseId and accountStockVariationId are
   * AccountAccount columns.
   */
  readonly accounts: Readonly<Record<string, GtTemplateFieldValues>>;
}

const literal = (value: string): GtTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: GtTemplateRefModel, xmlid: string): GtTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_gt.py with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped GT bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function gtChartTemplateDefaults(
  accounts: readonly GtAccountBundleRow[] = GT_ACCOUNTS,
  taxes: readonly GtTaxBundleRow[] = GT_TAXES,
  taxGroups: readonly GtTaxGroupBundleRow[] = GT_TAX_GROUPS,
): GtChartTemplateDefaults {
  const defaults: GtChartTemplateDefaults = {
    // _get_gt_template_data, template_gt.py:9-13
    codeDigits: '9',
    // _get_gt_res_company, template_gt.py:15-41
    company: {
      accountFiscalCountryId: ref('res.country', 'base.gt'),
      bankAccountCodePrefix: literal('1.0.01.0'),
      cashAccountCodePrefix: literal('1.0.02.0'),
      transferAccountCodePrefix: literal('1.0.03.01'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'cta110205'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'cta420101'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'cta710101'),
      accountDiscountExpenseAllocationId: ref('account.account', 'cta410102'),
      accountDiscountIncomeAllocationId: ref('account.account', 'cta420102'),
      accountSaleTaxId: ref('account.tax', 'impuestos_plantilla_iva_por_pagar'),
      accountPurchaseTaxId: ref('account.tax', 'impuestos_plantilla_iva_por_cobrar'),
      deferredExpenseAccountId: ref('account.account', 'cta130201'),
      deferredRevenueAccountId: ref('account.account', 'cta230101'),
      incomeAccountId: ref('account.account', 'cta410101'),
      expenseAccountId: ref('account.account', 'cta510101'),
      receivableAccountId: ref('account.account', 'cta110201'),
      payableAccountId: ref('account.account', 'cta210101'),
      downpaymentAccountId: ref('account.account', 'cta230101'),
      accountStockValuationId: ref('account.account', 'cta140101'),
      accountProductionWipAccountId: ref('account.account', 'cta140201'),
      accountProductionWipOverheadAccountId: ref('account.account', 'cta140202'),
    },
    // _get_gt_account_account, template_gt.py:43-58
    accounts: {
      cta120102: {
        assetDepreciationAccountId: ref('account.account', 'cta120201'),
        assetExpenseAccountId: ref('account.account', 'cta680101'),
      },
      cta120104: {
        assetDepreciationAccountId: ref('account.account', 'cta120201'),
        assetExpenseAccountId: ref('account.account', 'cta680101'),
      },
      cta120105: {
        assetDepreciationAccountId: ref('account.account', 'cta120201'),
        assetExpenseAccountId: ref('account.account', 'cta680101'),
      },
      cta120106: {
        assetDepreciationAccountId: ref('account.account', 'cta120201'),
        assetExpenseAccountId: ref('account.account', 'cta680101'),
      },
      cta120107: {
        assetDepreciationAccountId: ref('account.account', 'cta120201'),
        assetExpenseAccountId: ref('account.account', 'cta680101'),
      },
      cta120108: {
        assetDepreciationAccountId: ref('account.account', 'cta120201'),
        assetExpenseAccountId: ref('account.account', 'cta680101'),
      },
      cta120109: {
        assetDepreciationAccountId: ref('account.account', 'cta120201'),
        assetExpenseAccountId: ref('account.account', 'cta680101'),
      },
      cta120110: {
        assetDepreciationAccountId: ref('account.account', 'cta120201'),
        assetExpenseAccountId: ref('account.account', 'cta680101'),
      },
      cta140101: {
        accountStockExpenseId: ref('account.account', 'cta510101'),
        accountStockVariationId: ref('account.account', 'cta640101'),
      },
    },
  };
  assertGtTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertGtTemplateTargets(
  defaults: GtChartTemplateDefaults,
  accounts: readonly GtAccountBundleRow[],
  taxes: readonly GtTaxBundleRow[],
  taxGroups: readonly GtTaxGroupBundleRow[],
): void {
  // base.gt has no GT bundle row of its own; the tax groups declare the GT
  // country (their country_id is base.gt), so their codes are the evidence.
  const known: Readonly<Record<GtTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: GtTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new GtError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    if (!known['account.account'].has(xmlid)) {
      throw new GtError(
        'unknown_template_default_target',
        `unknown_template_default_target: account.${xmlid} -> account.account ${xmlid}`,
      );
    }
    visit(`account.${xmlid}`, fields);
  }
}
