// Chart-template defaults of l10n_it template_it.py as pure data.
//
// This module only exposes the mapping a caller applies to res.company and
// account.account rows. Keys are the Prisma field names of those rows
// (packages/pkg-db/prisma); the Odoo source name is the snake_case form of the
// same field. Values are literals or xmlid references tagged with their target
// model. Odoo keys _get_it_res_company by self.env.company.id; the mapping
// targets the company being loaded, so the id is the caller's.
import {
  IT_ACCOUNTS,
  IT_FISCAL_POSITIONS,
  IT_TAXES,
  IT_TAX_GROUPS,
  type ItAccountBundleRow,
  type ItFiscalPositionBundleRow,
  type ItTaxBundleRow,
  type ItTaxGroupBundleRow,
} from './bundle';
import { ItReferenceError } from './errors';

/** A template default's target model, referenced by its Odoo xmlid. */
export type ItTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type ItTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: ItTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type ItTemplateFieldValues = Readonly<Record<string, ItTemplateDefaultValue>>;

/** A source default this schema cannot store. */
export interface ItSkippedTemplateDefault {
  readonly field: string;
  readonly xmlid: string;
  readonly reason: 'no_column';
}

export interface ItChartTemplateDefaults {
  /** _get_it_template_data: empty, the Italian template sets no generic value. */
  readonly templateData: ItTemplateFieldValues;
  /** _get_it_res_company, keyed by Prisma CompanyAccount field. */
  readonly company: ItTemplateFieldValues;
  /** _get_it_account_account, keyed by the account template xmlid. */
  readonly accounts: Readonly<Record<string, ItTemplateFieldValues>>;
  /** Source defaults with no column in the pinned schema. */
  readonly skipped: readonly ItSkippedTemplateDefault[];
}

const literal = (value: string | boolean): ItTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: ItTemplateRefModel, xmlid: string): ItTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_it.py (45 lines). The bundle arguments exist for
 * the fail-closed check: with the shipped Italian data every target resolves,
 * and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function itChartTemplateDefaults(
  accounts: readonly ItAccountBundleRow[] = IT_ACCOUNTS,
  taxes: readonly ItTaxBundleRow[] = IT_TAXES,
  taxGroups: readonly ItTaxGroupBundleRow[] = IT_TAX_GROUPS,
  fiscalPositions: readonly ItFiscalPositionBundleRow[] = IT_FISCAL_POSITIONS,
): ItChartTemplateDefaults {
  const defaults: ItChartTemplateDefaults = {
    // template_it.py:9-11 returns {}.
    templateData: {},
    // template_it.py:13-36.
    company: {
      accountFiscalCountryId: ref('res.country', 'base.it'),
      bankAccountCodePrefix: literal('182'),
      cashAccountCodePrefix: literal('180'),
      transferAccountCodePrefix: literal('183'),
      accountDefaultPosReceivableAccountId: ref('account.account', '1508'),
      incomeCurrencyExchangeAccountId: ref('account.account', '3220'),
      expenseCurrencyExchangeAccountId: ref('account.account', '4920'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', '4111'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', '3111'),
      accountSaleTaxId: ref('account.tax', '22v'),
      accountPurchaseTaxId: ref('account.tax', '22am'),
      expenseAccountId: ref('account.account', '4101'),
      incomeAccountId: ref('account.account', '3101'),
      receivableAccountId: ref('account.account', '1501'),
      payableAccountId: ref('account.account', '2501'),
      accountStockValuationId: ref('account.account', '1404'),
    },
    // template_it.py:38-45.
    accounts: {
      '1404': {
        accountStockExpenseId: ref('account.account', '4101'),
        accountStockVariationId: ref('account.account', '4131'),
      },
    },
    // template_it.py:28-29; CompanyAccount has no deferred_expense_account_id
    // or deferred_revenue_account_id column (packages/pkg-db sidecars.prisma).
    skipped: [
      { field: 'deferredExpenseAccountId', xmlid: '1902', reason: 'no_column' },
      { field: 'deferredRevenueAccountId', xmlid: '2702', reason: 'no_column' },
    ],
  };
  assertItTemplateTargets(defaults, accounts, taxes, taxGroups, fiscalPositions);
  return defaults;
}

function assertItTemplateTargets(
  defaults: ItChartTemplateDefaults,
  accounts: readonly ItAccountBundleRow[],
  taxes: readonly ItTaxBundleRow[],
  taxGroups: readonly ItTaxGroupBundleRow[],
  fiscalPositions: readonly ItFiscalPositionBundleRow[],
): void {
  const countries = new Set<string>();
  for (const group of taxGroups) if (group.countryXmlid) countries.add(group.countryXmlid);
  for (const position of fiscalPositions)
    if (position.countryXmlid) countries.add(position.countryXmlid);
  const known: Readonly<Record<ItTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': countries,
  };
  const visit = (where: string, fields: ItTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new ItReferenceError(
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
