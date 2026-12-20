import {
  LU_ACCOUNTS,
  LU_TAXES,
  LU_TAX_GROUPS,
  type LuAccountBundleRow,
  type LuTaxBundleRow,
  type LuTaxGroupBundleRow,
} from './bundle';
import { LuTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_lu models/template_lu.py as pure data.
 *
 * Keys are Odoo field names from template_lu.py; no database mapping is
 * claimed (this package has no ORM or loader). Account and tax values are
 * template xmlids: Odoo resolves them against the loaded company chart.
 */

export type LuTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

export type LuTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: LuTemplateRefModel; readonly xmlid: string };

export type LuTemplateFieldValues = Readonly<Record<string, LuTemplateDefaultValue>>;

export interface LuChartTemplateDefaults {
  /** _get_lu_template_data (template_lu.py:9-13): account codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_lu_res_company (template_lu.py:15-37), applied to the loaded company. */
  readonly company: LuTemplateFieldValues;
  /** _get_lu_account_journal (template_lu.py:39-44), keyed by Odoo journal xmlid. */
  readonly journals: Readonly<Record<string, LuTemplateFieldValues>>;
}

/** template_lu.py:12 'code_digits': '6'. */
export const LU_CODE_DIGITS = '6';

/**
 * Odoo's code_digits normalization for active accounts
 * (account/models/chart_template.py:548-553): f'{code:<0{code_digits}}',
 * a left-aligned zero fill. l10n_lu declares 6 digits (template_lu.py:12), so
 * '61333' is stored as '613330' and '101' as '101000'. Inactive accounts keep
 * their raw code; the LU account CSV has no active column, so every row is
 * active.
 */
export function luAccountCode(code: string): string {
  return code.padEnd(Number(LU_CODE_DIGITS), '0');
}

const literal = (value: string | boolean): LuTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: LuTemplateRefModel, xmlid: string): LuTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_lu.py. The bundle arguments exist for the
 * fail-closed check: with the shipped LU bundle every target resolves, and a
 * bundle missing one throws LuTemplateError instead of returning a dangling
 * default.
 */
export function luChartTemplateDefaults(
  accounts: readonly LuAccountBundleRow[] = LU_ACCOUNTS,
  taxes: readonly LuTaxBundleRow[] = LU_TAXES,
  taxGroups: readonly LuTaxGroupBundleRow[] = LU_TAX_GROUPS,
): LuChartTemplateDefaults {
  const defaults: LuChartTemplateDefaults = {
    codeDigits: LU_CODE_DIGITS,
    company: {
      account_fiscal_country_id: ref('res.country', 'base.lu'),
      bank_account_code_prefix: literal('513'),
      cash_account_code_prefix: literal('516'),
      transfer_account_code_prefix: literal('517'),
      account_default_pos_receivable_account_id: ref('account.account', 'lu_2011_account_40111'),
      income_currency_exchange_account_id: ref('account.account', 'lu_2020_account_7561'),
      expense_currency_exchange_account_id: ref('account.account', 'lu_2020_account_6561'),
      account_journal_suspense_account_id: ref('account.account', 'lu_2011_account_484'),
      account_journal_early_pay_discount_loss_account_id: ref(
        'account.account',
        'lu_2020_account_65562',
      ),
      account_journal_early_pay_discount_gain_account_id: ref(
        'account.account',
        'lu_2020_account_75562',
      ),
      account_sale_tax_id: ref('account.tax', 'lu_2015_tax_VP-PA-17'),
      account_purchase_tax_id: ref('account.tax', 'lu_2015_tax_AP-PA-17'),
      expense_account_id: ref('account.account', 'lu_2011_account_6061'),
      income_account_id: ref('account.account', 'lu_2020_account_703001'),
      receivable_account_id: ref('account.account', 'lu_2011_account_4011'),
      payable_account_id: ref('account.account', 'lu_2011_account_44111'),
      account_stock_valuation_id: ref('account.account', 'lu_2011_account_301'),
    },
    journals: {
      sale: { refund_sequence: literal(true) },
      purchase: { refund_sequence: literal(true) },
    },
  };
  assertTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertTemplateTargets(
  defaults: LuChartTemplateDefaults,
  accounts: readonly LuAccountBundleRow[],
  taxes: readonly LuTaxBundleRow[],
  taxGroups: readonly LuTaxGroupBundleRow[],
): void {
  // base.lu has no LU bundle row of its own; the tax groups declare the LU
  // country (their countryCode is LU), so they are the evidence.
  const known: Readonly<Record<LuTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    ),
  };
  const visit = (where: string, fields: LuTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new LuTemplateError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.journals))
    visit(`journal.${xmlid}`, fields);
}
