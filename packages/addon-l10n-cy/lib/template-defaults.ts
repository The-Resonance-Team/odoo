import {
  CY_ACCOUNTS,
  CY_TAXES,
  CY_TAX_GROUPS,
  type CyAccountBundleRow,
  type CyTaxBundleRow,
  type CyTaxGroupBundleRow,
} from './bundle';
import { CyTemplateDefaultError } from './errors';

/**
 * Chart-template defaults of l10n_cy models/template_cy.py as pure data.
 *
 * No ORM is ported in this package, so the keys are Odoo's own field names
 * (snake_case) and the values keep Odoo's xmlid references; no Prisma field
 * mapping is claimed. Odoo keys `_get_cy_res_company` by
 * `self.env.company.id`, so the mapping targets one company: the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type CyTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type CyTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'ref'; readonly model: CyTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type CyTemplateFieldValues = Readonly<Record<string, CyTemplateDefaultValue>>;

export interface CyChartTemplateDefaults {
  /** `_get_cy_template_data` `code_digits`: account codes are padded to 4. */
  readonly codeDigits: string;
  /** `_get_cy_res_company`, applied to the loaded company. */
  readonly company: CyTemplateFieldValues;
  /** `_get_cy_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, CyTemplateFieldValues>>;
}

const literal = (value: string): CyTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: CyTemplateRefModel, xmlid: string): CyTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_cy.py:8-41 with its xmlid target.
 *
 * The bundle arguments exist for the fail-closed check: with the shipped CY
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function cyChartTemplateDefaults(
  accounts: readonly CyAccountBundleRow[] = CY_ACCOUNTS,
  taxes: readonly CyTaxBundleRow[] = CY_TAXES,
  taxGroups: readonly CyTaxGroupBundleRow[] = CY_TAX_GROUPS,
): CyChartTemplateDefaults {
  const defaults: CyChartTemplateDefaults = {
    // template_cy.py:8-12 (_get_cy_template_data).
    codeDigits: '4',
    // template_cy.py:14-33 (_get_cy_res_company).
    company: {
      account_fiscal_country_id: ref('res.country', 'base.cy'),
      bank_account_code_prefix: literal('1200'),
      cash_account_code_prefix: literal('1231'),
      transfer_account_code_prefix: literal('1261'),
      account_default_pos_receivable_account_id: ref('account.account', 'cy_1100'),
      income_currency_exchange_account_id: ref('account.account', 'cy_7910'),
      expense_currency_exchange_account_id: ref('account.account', 'cy_7910'),
      account_sale_tax_id: ref('account.tax', 'VAT_S_IN_CY_19_G'),
      account_purchase_tax_id: ref('account.tax', 'VAT_P_IN_CY_19_G'),
      expense_account_id: ref('account.account', 'cy_5100'),
      income_account_id: ref('account.account', 'cy_4000'),
      receivable_account_id: ref('account.account', 'cy_1100'),
      payable_account_id: ref('account.account', 'cy_2100'),
      account_stock_valuation_id: ref('account.account', 'cy_1020'),
    },
    // template_cy.py:35-41 (_get_cy_account_account).
    accounts: {
      cy_1020: { account_stock_variation_id: ref('account.account', 'cy_5000') },
    },
  };
  assertCyTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertCyTemplateTargets(
  defaults: CyChartTemplateDefaults,
  accounts: readonly CyAccountBundleRow[],
  taxes: readonly CyTaxBundleRow[],
  taxGroups: readonly CyTaxGroupBundleRow[],
): void {
  // base.cy has no bundle row of its own; the tax groups declare the CY
  // country (their country_id is base.cy), so their codes are the evidence.
  const known: Readonly<Record<CyTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: CyTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new CyTemplateDefaultError(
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
