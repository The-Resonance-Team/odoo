import {
  CL_ACCOUNTS,
  CL_TAXES,
  CL_TAX_GROUPS,
  type ClAccountBundleRow,
  type ClTaxBundleRow,
  type ClTaxGroupBundleRow,
  type ClTranslatedText,
} from './bundle';
import { ClDataError } from './errors';

/**
 * Chart-template defaults of l10n_cl template_cl.py as pure data.
 *
 * No rewrite model consumes this mapping yet (the ORM loading is out of
 * scope), so the keys stay Odoo's snake_case field names instead of Prisma
 * field names. A later loader can map them.
 */

/** Target model of a template default referenced by its Odoo xmlid. */
export type ClTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

export type ClTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | number | boolean }
  | { readonly kind: 'text'; readonly value: ClTranslatedText }
  | { readonly kind: 'ref'; readonly model: ClTemplateRefModel; readonly xmlid: string };

export type ClTemplateFieldValues = Readonly<Record<string, ClTemplateDefaultValue>>;

/** The l10n_cl template defaults: company, accounts and journals. */
export interface ClChartTemplateDefaults {
  /** `_get_cl_template_data` code_digits: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_cl_res_company`, applied to the loaded company. */
  readonly company: ClTemplateFieldValues;
  /** `_get_cl_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, ClTemplateFieldValues>>;
  /** `_get_cl_account_journal`, keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, ClTemplateFieldValues>>;
}

const literal = (value: string | number | boolean): ClTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: ClTranslatedText): ClTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: ClTemplateRefModel, xmlid: string): ClTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_cl.py (65 lines) with its xmlid target. The
 * bundle arguments exist for the fail-closed check: with the shipped CL
 * bundle every target resolves, and a bundle missing one throws
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function clChartTemplateDefaults(
  accounts: readonly ClAccountBundleRow[] = CL_ACCOUNTS,
  taxes: readonly ClTaxBundleRow[] = CL_TAXES,
  taxGroups: readonly ClTaxGroupBundleRow[] = CL_TAX_GROUPS,
): ClChartTemplateDefaults {
  const defaults: ClChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      anglo_saxon_accounting: literal(true),
      account_fiscal_country_id: ref('res.country', 'base.cl'),
      bank_account_code_prefix: literal('1101'),
      cash_account_code_prefix: literal('1101'),
      transfer_account_code_prefix: literal('117'),
      account_default_pos_receivable_account_id: ref('account.account', 'account_110421'),
      income_currency_exchange_account_id: ref('account.account', 'account_320265'),
      expense_currency_exchange_account_id: ref('account.account', 'account_410195'),
      tax_calculation_rounding_method: literal('round_globally'),
      account_sale_tax_id: ref('account.tax', 'ITAX_19'),
      account_purchase_tax_id: ref('account.tax', 'OTAX_19'),
      deferred_expense_account_id: ref('account.account', 'account_110820'),
      expense_account_id: ref('account.account', 'account_410235'),
      income_account_id: ref('account.account', 'account_310115'),
      receivable_account_id: ref('account.account', 'account_110310'),
      payable_account_id: ref('account.account', 'account_210210'),
      downpayment_account_id: ref('account.account', 'account_310140'),
      withholding_tax_base_account_id: ref('account.account', 'account_210715'),
      account_stock_valuation_id: ref('account.account', 'account_110612'),
      account_production_wip_account_id: ref('account.account', 'account_110660'),
      account_production_wip_overhead_account_id: ref('account.account', 'account_410255'),
    },
    accounts: {
      account_110612: {
        account_stock_expense_id: ref('account.account', 'account_410230'),
        account_stock_variation_id: ref('account.account', 'account_603100'),
      },
      account_110625: {
        asset_depreciation_account_id: ref('account.account', 'account_121310'),
        asset_expense_account_id: ref('account.account', 'account_410141'),
      },
      account_110730: {
        asset_depreciation_account_id: ref('account.account', 'account_121310'),
        asset_expense_account_id: ref('account.account', 'account_420120'),
      },
      account_121110: {
        asset_depreciation_account_id: ref('account.account', 'account_121310'),
        asset_expense_account_id: ref('account.account', 'account_410141'),
      },
      account_121120: {
        asset_depreciation_account_id: ref('account.account', 'account_121320'),
        asset_expense_account_id: ref('account.account', 'account_410141'),
      },
      account_121130: {
        asset_depreciation_account_id: ref('account.account', 'account_121330'),
        asset_expense_account_id: ref('account.account', 'account_410141'),
      },
      account_150405: {
        asset_depreciation_account_id: ref('account.account', 'account_121330'),
        asset_expense_account_id: ref('account.account', 'account_420120'),
      },
    },
    journals: {
      domestic_purchase: {
        name: text({ en_US: 'Domestic Purchases' }),
        code: literal('DMP'),
        type: literal('purchase'),
        sequence: literal(2),
        l10n_latam_use_documents: literal(true),
        default_account_id: ref('account.account', 'account_410235'),
      },
    },
  };
  assertClTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertClTemplateTargets(
  defaults: ClChartTemplateDefaults,
  accounts: readonly ClAccountBundleRow[],
  taxes: readonly ClTaxBundleRow[],
  taxGroups: readonly ClTaxGroupBundleRow[],
): void {
  // base.cl has no CL bundle row of its own; every CL tax group declares it.
  const known: Readonly<Record<ClTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: ClTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new ClDataError(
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
