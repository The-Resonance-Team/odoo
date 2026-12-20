import {
  PE_ACCOUNTS,
  PE_TAXES,
  PE_TAX_GROUPS,
  type PeAccountBundleRow,
  type PeTaxBundleRow,
  type PeTaxGroupBundleRow,
} from './bundle';

/**
 * Chart-template defaults of l10n_pe template_pe.py as pure data.
 *
 * Source: odoo-old/addons/l10n_pe/models/template_pe.py:6-60
 * (Odoo 20 @ 67611077d3ee). The loader stays in the caller: this module only
 * exposes the mapping Odoo applies to res.company, account.journal and
 * account.account rows. Keys are the Odoo field names; a target row is named
 * by its module-local template xmlid.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type PeTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type PeTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | {
      readonly kind: 'ref';
      readonly model: PeTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type PeTemplateFieldValues = Readonly<Record<string, PeTemplateDefaultValue>>;

/** The PE template defaults, keyed like Odoo's @template decorators. */
export interface PeChartTemplateDefaults {
  /** `_get_pe_template_data` `code_digits`: account codes are padded to 7. */
  readonly codeDigits: string;
  /**
   * `_get_pe_res_company`. `deferredExpenseAccountId` and
   * `deferredRevenueAccountId` have no column anywhere in the pinned schema;
   * `downpaymentAccountId` lives on the sale company sidecar and
   * `accountProductionWipAccountId`/`...Overhead...` on the stock_account
   * sidecar, the rest on CompanyAccount.
   */
  readonly company: PeTemplateFieldValues;
  /** `_get_pe_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, PeTemplateFieldValues>>;
  /** `_get_pe_account_journal`, keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, PeTemplateFieldValues>>;
}

/** A template default that names a record the supplied bundle does not hold. */
export class PeChartTemplateError extends Error {
  readonly code = 'unknown_template_default_target';

  constructor(message: string) {
    super(message);
    this.name = 'PeChartTemplateError';
  }
}

const literal = (value: string | boolean): PeTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: PeTemplateRefModel, xmlid: string): PeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const account = (xmlid: string): PeTemplateDefaultValue => ref('account.account', xmlid);
const tax = (xmlid: string): PeTemplateDefaultValue => ref('account.tax', xmlid);

/**
 * Every default of template_pe.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped PE bundle every target
 * resolves, and a bundle missing one throws a typed error instead of
 * returning a dangling default.
 */
export function peChartTemplateDefaults(
  accounts: readonly PeAccountBundleRow[] = PE_ACCOUNTS,
  taxes: readonly PeTaxBundleRow[] = PE_TAXES,
  taxGroups: readonly PeTaxGroupBundleRow[] = PE_TAX_GROUPS,
): PeChartTemplateDefaults {
  const defaults: PeChartTemplateDefaults = {
    // _get_pe_template_data, template_pe.py:9-13
    codeDigits: '7',
    company: {
      // _get_pe_res_company, template_pe.py:15-43
      accountFiscalCountryId: ref('res.country', 'base.pe'),
      bankAccountCodePrefix: literal('1041'),
      cashAccountCodePrefix: literal('1031'),
      transferAccountCodePrefix: literal('1051'),
      accountDefaultPosReceivableAccountId: account('chart1215'),
      incomeCurrencyExchangeAccountId: account('chart776'),
      expenseCurrencyExchangeAccountId: account('chart676'),
      accountJournalEarlyPayDiscountLossAccountId: account('chart675'),
      accountJournalEarlyPayDiscountGainAccountId: account('chart775'),
      accountDiscountExpenseAllocationId: account('chart7411'),
      accountDiscountIncomeAllocationId: account('chart7311'),
      accountSaleTaxId: tax('sale_tax_igv_18'),
      accountPurchaseTaxId: tax('purchase_tax_igv_18'),
      deferredExpenseAccountId: account('chart189'),
      deferredRevenueAccountId: account('chart496'),
      expenseAccountId: account('chart6011'),
      incomeAccountId: account('chart70121'),
      receivableAccountId: account('chart1213'),
      payableAccountId: account('chart4212'),
      downpaymentAccountId: account('chart496'),
      accountStockValuationId: account('chart20111'),
      accountProductionWipAccountId: account('chart23111'),
      accountProductionWipOverheadAccountId: account('chart23113'),
    },
    accounts: {
      // _get_pe_account_account, template_pe.py:53-60
      chart20111: {
        accountStockExpenseId: account('chart6111'),
        accountStockVariationId: account('chart69121'),
      },
    },
    journals: {
      // _get_pe_account_journal, template_pe.py:45-51
      purchase: { defaultAccountId: account('chart6011') },
    },
  };
  assertPeTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertPeTemplateTargets(
  defaults: PeChartTemplateDefaults,
  accounts: readonly PeAccountBundleRow[],
  taxes: readonly PeTaxBundleRow[],
  taxGroups: readonly PeTaxGroupBundleRow[],
): void {
  // base.pe has no PE bundle row of its own; the tax groups declare the PE
  // country (their country_id is base.pe), so their codes are the evidence.
  const known: Readonly<Record<PeTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryXmlid.split('.')[1]}`)),
  };
  const visit = (where: string, fields: PeTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new PeChartTemplateError(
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
