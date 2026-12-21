import {
  CZ_ACCOUNTS,
  CZ_TAX_GROUPS,
  CZ_TAXES,
  type CzAccountBundleRow,
  type CzTaxBundleRow,
  type CzTaxGroupBundleRow,
} from './bundle';

/**
 * Chart-template defaults of l10n_cz template_cz.py as pure data.
 *
 * Source: odoo-old/addons/l10n_cz/models/template_cz.py:10-111 (Odoo 20 @
 * 67611077d3ee). The loader remains the only writer: this module exposes the
 * mapping a caller applies to res.company and account.account rows. Keys are
 * Odoo field names (this package has no database schema of its own); the value
 * is either a literal or a reference to another template xmlid.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type CzTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type CzTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'ref'; readonly model: CzTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type CzTemplateFieldValues = Readonly<Record<string, CzTemplateDefaultValue>>;

export interface CzChartTemplateDefaults {
  /** `_get_cz_template_data` code_digits: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_cz_res_company`, applied to the company being loaded. */
  readonly company: CzTemplateFieldValues;
  /** `_get_cz_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, CzTemplateFieldValues>>;
}

const literal = (value: string): CzTemplateDefaultValue => ({ kind: 'literal', value });
const ref = (model: CzTemplateRefModel, xmlid: string): CzTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_cz.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped CZ bundle every target
 * resolves, and a bundle missing one throws
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function czChartTemplateDefaults(
  accounts: readonly CzAccountBundleRow[] = CZ_ACCOUNTS,
  taxes: readonly CzTaxBundleRow[] = CZ_TAXES,
  taxGroups: readonly CzTaxGroupBundleRow[] = CZ_TAX_GROUPS,
): CzChartTemplateDefaults {
  const defaults: CzChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      // _get_cz_res_company, template_cz.py:16-38.
      account_fiscal_country_id: ref('res.country', 'base.cz'),
      bank_account_code_prefix: literal('221'),
      cash_account_code_prefix: literal('211'),
      transfer_account_code_prefix: literal('261'),
      income_currency_exchange_account_id: ref('account.account', 'chart_cz_663000'),
      expense_currency_exchange_account_id: ref('account.account', 'chart_cz_563000'),
      account_journal_suspense_account_id: ref('account.account', 'chart_cz_261000'),
      default_cash_difference_income_account_id: ref('account.account', 'chart_cz_668000'),
      default_cash_difference_expense_account_id: ref('account.account', 'chart_cz_568000'),
      account_default_pos_receivable_account_id: ref('account.account', 'chart_cz_311001'),
      account_sale_tax_id: ref('account.tax', 'l10n_cz_21_domestic_supplies'),
      account_purchase_tax_id: ref('account.tax', 'l10n_cz_21_receipt_domestic_supplies'),
      expense_account_id: ref('account.account', 'chart_cz_504000'),
      income_account_id: ref('account.account', 'chart_cz_604000'),
      receivable_account_id: ref('account.account', 'chart_cz_311000'),
      payable_account_id: ref('account.account', 'chart_cz_321000'),
      account_stock_valuation_id: ref('account.account', 'chart_cz_131000'),
    },
    accounts: {
      // _get_cz_account_account, template_cz.py:69-111.
      chart_cz_131000: {
        account_stock_expense_id: ref('account.account', 'chart_cz_504000'),
        account_stock_variation_id: ref('account.account', 'chart_cz_583000'),
      },
      chart_cz_021000: {
        asset_depreciation_account_id: ref('account.account', 'chart_cz_081000'),
        asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
      },
      chart_cz_022100: {
        asset_depreciation_account_id: ref('account.account', 'chart_cz_082100'),
        asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
      },
      chart_cz_022200: {
        asset_depreciation_account_id: ref('account.account', 'chart_cz_082200'),
        asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
      },
      chart_cz_022300: {
        asset_depreciation_account_id: ref('account.account', 'chart_cz_082300'),
        asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
      },
      chart_cz_022400: {
        asset_depreciation_account_id: ref('account.account', 'chart_cz_082400'),
        asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
      },
      chart_cz_022500: {
        asset_depreciation_account_id: ref('account.account', 'chart_cz_082500'),
        asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
      },
      chart_cz_022510: {
        asset_depreciation_account_id: ref('account.account', 'chart_cz_082510'),
        asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
      },
      chart_cz_022900: {
        asset_depreciation_account_id: ref('account.account', 'chart_cz_082900'),
        asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
      },
    },
  };
  assertCzTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertCzTemplateTargets(
  defaults: CzChartTemplateDefaults,
  accounts: readonly CzAccountBundleRow[],
  taxes: readonly CzTaxBundleRow[],
  taxGroups: readonly CzTaxGroupBundleRow[],
): void {
  // base.cz has no bundle row of its own; the tax groups declare the country.
  const known: Readonly<Record<CzTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    ),
  };
  const visit = (where: string, fields: CzTemplateFieldValues): void => {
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
}

/** The demo move keys template_cz.py:44-63 copies the invoice date onto. */
export const CZ_DEMO_MOVE_KEYS = [
  'demo_invoice_1',
  'demo_invoice_2',
  'demo_invoice_3',
  'demo_invoice_followup',
  'demo_invoice_5',
  'demo_invoice_6',
  'demo_invoice_7',
  'demo_invoice_8',
  'demo_invoice_equipment_purchase',
  'demo_invoice_9',
  'demo_invoice_10',
  'demo_move_auto_reconcile_1',
  'demo_move_auto_reconcile_2',
  'demo_move_auto_reconcile_3',
  'demo_move_auto_reconcile_4',
  'demo_move_auto_reconcile_5',
  'demo_move_auto_reconcile_6',
  'demo_move_auto_reconcile_7',
] as const;

export interface CzDemoMoveValues {
  readonly invoiceDate?: string | null;
  readonly [field: string]: unknown;
}

/**
 * `_get_demo_data_move` (template_cz.py:40-67) for template 'cz': every listed
 * demo move that has an invoice date gets `taxable_supply_date` = that date.
 * Odoo mutates the vals dict in place and looks moves up through
 * `company_xmlid`; the port returns fresh values keyed by the demo key and
 * ignores a missing key instead of raising KeyError.
 */
export function czDemoMoveTaxableSupplyDates<T extends CzDemoMoveValues>(
  moves: Readonly<Record<string, T>>,
): Record<string, T & { readonly taxableSupplyDate?: string }> {
  const keys = new Set<string>(CZ_DEMO_MOVE_KEYS);
  const out: Record<string, T & { readonly taxableSupplyDate?: string }> = {};
  for (const [key, vals] of Object.entries(moves)) {
    out[key] =
      keys.has(key) && vals.invoiceDate
        ? { ...vals, taxableSupplyDate: vals.invoiceDate }
        : { ...vals };
  }
  return out;
}
