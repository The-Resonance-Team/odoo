import {
  RS_ACCOUNTS,
  RS_TAX_GROUPS,
  RS_TAXES,
  type RsAccountBundleRow,
  type RsTaxBundleRow,
  type RsTaxGroupBundleRow,
} from './bundle';
import { RsBundleError } from './errors';

/**
 * Chart-template defaults of l10n_rs models/template_rs.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company. Keys are the Prisma field names of the
 * company row; the Odoo source name is the snake_case form of the same field.
 *
 * Odoo keys _get_rs_res_company by self.env.company.id
 * (template_rs.py:18); the mapping targets the company being loaded, so the
 * id is the caller's. l10n_rs defines no account or journal template defaults,
 * so only the company section exists.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type RsTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type RsTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: RsTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type RsTemplateFieldValues = Readonly<Record<string, RsTemplateDefaultValue>>;

export interface RsChartTemplateDefaults {
  /** _get_rs_template_data code_digits: account codes are padded to 4. */
  readonly codeDigits: string;
  /** _get_rs_res_company. */
  readonly company: RsTemplateFieldValues;
}

const literal = (value: string | boolean): RsTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: RsTemplateRefModel, xmlid: string): RsTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_rs.py:9-35 with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped RS bundle every
 * target resolves, and a bundle missing one throws a typed
 * unknown_template_default_target instead of returning a dangling default.
 */
export function rsChartTemplateDefaults(
  accounts: readonly RsAccountBundleRow[] = RS_ACCOUNTS,
  taxes: readonly RsTaxBundleRow[] = RS_TAXES,
  taxGroups: readonly RsTaxGroupBundleRow[] = RS_TAX_GROUPS,
): RsChartTemplateDefaults {
  const defaults: RsChartTemplateDefaults = {
    codeDigits: '4',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.rs'),
      bankAccountCodePrefix: literal('241'),
      cashAccountCodePrefix: literal('243'),
      transferAccountCodePrefix: literal('250'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'rs_663'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'rs_563'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'rs_6791'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'rs_5791'),
      accountSaleTaxId: ref('account.tax', 'rs_sale_vat_20'),
      accountPurchaseTaxId: ref('account.tax', 'rs_purchase_vat_20'),
      expenseAccountId: ref('account.account', 'rs_501'),
      incomeAccountId: ref('account.account', 'rs_604'),
      receivableAccountId: ref('account.account', 'rs_204'),
      payableAccountId: ref('account.account', 'rs_435'),
    },
  };
  assertRsTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertRsTemplateTargets(
  defaults: RsChartTemplateDefaults,
  accounts: readonly RsAccountBundleRow[],
  taxes: readonly RsTaxBundleRow[],
  taxGroups: readonly RsTaxGroupBundleRow[],
): void {
  // base.rs has no RS bundle row of its own; the tax groups declare the RS
  // country (their country_id is base.rs), so their codes are the evidence.
  const known: Readonly<Record<RsTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    ),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new RsBundleError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
