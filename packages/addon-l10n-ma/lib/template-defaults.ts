import {
  MA_ACCOUNTS,
  MA_TAXES,
  MA_TAX_GROUPS,
  type MaAccountBundleRow,
  type MaTaxBundleRow,
  type MaTaxGroupBundleRow,
} from './bundle';

/**
 * Chart-template defaults of l10n_ma models/template_ma.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company, account.account and account.journal rows.
 * Keys are the Prisma field names of those rows (the camelCase form of the
 * Odoo source field). Odoo keys _get_ma_res_company by self.env.company.id
 * (template_ma.py:18); the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type MaTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type MaTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: MaTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type MaTemplateFieldValues = Readonly<Record<string, MaTemplateDefaultValue>>;

/** The MA template defaults: `company` applies to the loaded company, `accounts` is keyed by account xmlid. */
export interface MaChartTemplateDefaults {
  /** `_get_ma_template_data` `code_digits`: account codes are padded to 6 (template_ma.py:9-13). */
  readonly codeDigits: string;
  /** `_get_ma_res_company` (template_ma.py:15-41). */
  readonly company: MaTemplateFieldValues;
  /** `_get_ma_account_account`, keyed by account xmlid (template_ma.py:43-73). */
  readonly accounts: Readonly<Record<string, MaTemplateFieldValues>>;
}

/** A default that names a record the loaded bundle does not contain. */
export class MaTemplateError extends Error {
  readonly code = 'unknown_template_default_target' as const;

  constructor(message: string) {
    super(message);
    this.name = 'MaTemplateError';
  }
}

const literal = (value: string | boolean): MaTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: MaTemplateRefModel, xmlid: string): MaTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/** One asset account's depreciation/expense pair (template_ma.py:46-68). */
const assetAccount = (depreciation: string, expense: string): MaTemplateFieldValues => ({
  assetDepreciationAccountId: ref('account.account', depreciation),
  assetExpenseAccountId: ref('account.account', expense),
});

/**
 * Every default of template_ma.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped MA bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function maChartTemplateDefaults(
  accounts: readonly MaAccountBundleRow[] = MA_ACCOUNTS,
  taxes: readonly MaTaxBundleRow[] = MA_TAXES,
  taxGroups: readonly MaTaxGroupBundleRow[] = MA_TAX_GROUPS,
): MaChartTemplateDefaults {
  const defaults: MaChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      displayInvoiceAmountTotalWords: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.ma'),
      bankAccountCodePrefix: literal('5141'),
      cashAccountCodePrefix: literal('51611'),
      transferAccountCodePrefix: literal('5115'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'pcg_34218'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'pcg_7331'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'pcg_6331'),
      accountJournalSuspenseAccountId: ref('account.account', 'pcg_3497'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'pcg_73861'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'pcg_63861'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'pcg_73862'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'pcg_63862'),
      accountSaleTaxId: ref('account.tax', 'vat_out_20_80'),
      accountPurchaseTaxId: ref('account.tax', 'vat_in_20_146'),
      incomeAccountId: ref('account.account', 'pcg_7111'),
      expenseAccountId: ref('account.account', 'pcg_6111'),
      receivableAccountId: ref('account.account', 'pcg_34211'),
      payableAccountId: ref('account.account', 'pcg_44111'),
      // template_ma.py:38 writes the string 'True'; res.company.tax_exigibility
      // is a Boolean (account/models/company.py:238), so the ORM converts it to true.
      taxExigibility: literal(true),
      accountStockValuationId: ref('account.account', 'pcg_31211'),
    },
    accounts: {
      pcg_2313: assetAccount('pcg_28313', 'pcg_61931'),
      pcg_2314: assetAccount('pcg_28314', 'pcg_61931'),
      pcg_2316: assetAccount('pcg_28316', 'pcg_61931'),
      pcg_2318: assetAccount('pcg_28318', 'pcg_61931'),
      pcg_23211: assetAccount('pcg_28321', 'pcg_61932'),
      pcg_23214: assetAccount('pcg_28321', 'pcg_61932'),
      pcg_23218: assetAccount('pcg_28321', 'pcg_61932'),
      pcg_2323: assetAccount('pcg_28323', 'pcg_61932'),
      pcg_2325: assetAccount('pcg_28325', 'pcg_61932'),
      pcg_2327: assetAccount('pcg_28327', 'pcg_61932'),
      pcg_2328: assetAccount('pcg_28328', 'pcg_61932'),
      pcg_2331: assetAccount('pcg_28331', 'pcg_61933'),
      pcg_23321: assetAccount('pcg_28332', 'pcg_61933'),
      pcg_23324: assetAccount('pcg_28332', 'pcg_61933'),
      pcg_2333: assetAccount('pcg_28333', 'pcg_61933'),
      pcg_2338: assetAccount('pcg_28338', 'pcg_61933'),
      pcg_2340: assetAccount('pcg_2834', 'pcg_61934'),
      pcg_2351: assetAccount('pcg_28351', 'pcg_61935'),
      pcg_2352: assetAccount('pcg_28352', 'pcg_61935'),
      pcg_2355: assetAccount('pcg_28355', 'pcg_61935'),
      pcg_2356: assetAccount('pcg_28356', 'pcg_61935'),
      pcg_2358: assetAccount('pcg_28358', 'pcg_61935'),
      pcg_2380: assetAccount('pcg_2838', 'pcg_61938'),
      pcg_31211: {
        accountStockExpenseId: ref('account.account', 'pcg_61211'),
        accountStockVariationId: ref('account.account', 'pcg_61241'),
      },
    },
  };
  assertMaTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertMaTemplateTargets(
  defaults: MaChartTemplateDefaults,
  accounts: readonly MaAccountBundleRow[],
  taxes: readonly MaTaxBundleRow[],
  taxGroups: readonly MaTaxGroupBundleRow[],
): void {
  // The tax groups declare the MA country (their country_id is base.ma), so
  // their codes are the evidence for the res.country reference.
  const known: Readonly<Record<MaTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode === null ? [] : [`base.${row.countryCode.toLowerCase()}`],
      ),
    ),
  };
  const visit = (where: string, fields: MaTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new MaTemplateError(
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
