// Chart-template defaults of l10n_ec template_ec.py (lines 8-100) as pure data.
//
// The loader remains the only writer: this module exposes the mapping a caller
// applies to res.company (and its Company/CompanyAccount sidecars),
// account.account and account.journal rows. Keys are the Odoo field names in
// camelCase; a storage port maps them to its column names. _get_ec_res_company
// is keyed by self.env.company.id in Odoo; the mapping targets the company
// being loaded, so the id is the caller's.
import {
  EC_ACCOUNTS,
  EC_TAXES,
  EC_TAX_GROUPS,
  type EcAccountBundleRow,
  type EcTaxBundleRow,
  type EcTaxGroupBundleRow,
  type EcTranslatedText,
} from './bundle';
import { EcUserError } from './errors';

/** A template default's target model, referenced by its Odoo xmlid. */
export type EcTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type EcTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: EcTranslatedText }
  | { readonly kind: 'ref'; readonly model: EcTemplateRefModel; readonly xmlid: string }
  /** l10n_ec_emission_address_id = self.env.company.partner_id.id (dynamic). */
  | { readonly kind: 'company_partner' };

/** A row's field-name to default-value mapping. */
export type EcTemplateFieldValues = Readonly<Record<string, EcTemplateDefaultValue>>;

export interface EcChartTemplateDefaults {
  /** _get_ec_template_data: account codes are padded to 4 digits. */
  readonly codeDigits: string;
  /** _get_ec_res_company (template_ec.py:25-54), keyed by Odoo field name. */
  readonly company: EcTemplateFieldValues;
  /** _get_ec_account_journal (template_ec.py:56-69), keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, EcTemplateFieldValues>>;
  /** _get_ec_account_account (template_ec.py:71-88), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, EcTemplateFieldValues>>;
  /** _get_account_parent_xmlid for template 'ec' (template_ec.py:15-23). */
  readonly accountParentXmlids: Readonly<Record<string, string>>;
  /** _get_ec_stock_location valuation accounts by location usage (template_ec.py:89-100). */
  readonly stockLocationValuation: {
    readonly inventory: string;
    readonly production: string;
  };
}

/** _get_account_parent_xmlid's EC table (template_ec.py:17-20). */
const EC_ACCOUNT_PARENT_XMLIDS: Readonly<Record<string, string>> = {
  '11010201': 'ec110102',
  '1101030': 'ec110103',
};

const literal = (value: string | boolean): EcTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: EcTranslatedText): EcTemplateDefaultValue => ({ kind: 'text', value });
const account = (xmlid: string): EcTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): EcTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});

/**
 * Every default of template_ec.py (lines 10-100). The bundle arguments exist for the
 * fail-closed check: with the shipped EC bundle every target resolves, and a
 * bundle missing one throws a typed `unknown_template_default_target`.
 */
export function ecChartTemplateDefaults(
  accounts: readonly EcAccountBundleRow[] = EC_ACCOUNTS,
  taxes: readonly EcTaxBundleRow[] = EC_TAXES,
  taxGroups: readonly EcTaxGroupBundleRow[] = EC_TAX_GROUPS,
): EcChartTemplateDefaults {
  const defaults: EcChartTemplateDefaults = {
    codeDigits: '4',
    company: {
      accountFiscalCountryId: { kind: 'ref', model: 'res.country', xmlid: 'base.ec' },
      bankAccountCodePrefix: literal('11010201'),
      cashAccountCodePrefix: literal('1101010'),
      transferAccountCodePrefix: literal('1101030'),
      accountDefaultPosReceivableAccountId: account('ec1102050103'),
      incomeCurrencyExchangeAccountId: account('ec430501'),
      expenseCurrencyExchangeAccountId: account('ec520304'),
      accountJournalEarlyPayDiscountLossAccountId: account('ec_early_pay_discount_loss'),
      accountJournalEarlyPayDiscountGainAccountId: account('ec_early_pay_discount_gain'),
      defaultCashDifferenceIncomeAccountId: account('ec_income_cash_difference'),
      defaultCashDifferenceExpenseAccountId: account('ec_expense_cash_difference'),
      accountSaleTaxId: tax('tax_vat_15_411_goods'),
      accountPurchaseTaxId: tax('tax_vat_15_510_sup_01'),
      deferredExpenseAccountId: account('ec_other_downpayments'),
      deferredRevenueAccountId: account('ec220901'),
      expenseAccountId: account('ec510102'),
      incomeAccountId: account('ec410101'),
      receivableAccountId: account('ec1102050101'),
      payableAccountId: account('ec210301'),
      downpaymentAccountId: account('ec2110'),
      taxCalculationRoundingMethod: literal('round_per_line'),
      accountStockValuationId: account('ec110306'),
      accountProductionWipAccountId: account('ec110302'),
      accountProductionWipOverheadAccountId: account('ec51040801'),
    },
    journals: {
      sale: {
        name: text({ en_US: '001-001 Facturas de cliente' }),
        l10nEcEntity: literal('001'),
        l10nEcEmission: literal('001'),
        l10nEcEmissionAddressId: { kind: 'company_partner' },
      },
      purchase: {
        defaultAccountId: account('ec510102'),
      },
    },
    accounts: {
      ec110306: {
        accountStockExpenseId: account('ec510106'),
        accountStockVariationId: account('ec110310'),
      },
      ec120102: {
        assetDepreciationAccountId: account('ec12011201'),
        assetExpenseAccountId: account('ec51040101'),
      },
      ec120104: {
        assetDepreciationAccountId: account('ec12011203'),
        assetExpenseAccountId: account('ec51040103'),
      },
      ec120105: {
        assetDepreciationAccountId: account('ec12011204'),
        assetExpenseAccountId: account('ec51040104'),
      },
      ec120106: {
        assetDepreciationAccountId: account('ec12011205'),
        assetExpenseAccountId: account('ec51040105'),
      },
      ec120107: {
        assetDepreciationAccountId: account('ec12011206'),
        assetExpenseAccountId: account('ec51040106'),
      },
      ec120108: {
        assetDepreciationAccountId: account('ec12011207'),
        assetExpenseAccountId: account('ec51040107'),
      },
      ec120109: {
        assetDepreciationAccountId: account('ec12011208'),
        assetExpenseAccountId: account('ec51040108'),
      },
      ec120110: {
        assetDepreciationAccountId: account('ec12011209'),
        assetExpenseAccountId: account('ec51040109'),
      },
      ec120111: {
        assetDepreciationAccountId: account('ec12011210'),
        assetExpenseAccountId: account('ec51040110'),
      },
    },
    accountParentXmlids: EC_ACCOUNT_PARENT_XMLIDS,
    stockLocationValuation: { inventory: 'ec510112', production: 'ec110302' },
  };
  assertEcTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

/**
 * _get_account_parent_xmlid (template_ec.py:15-23): the EC override only for
 * template 'ec'; other templates keep their own mapping (Odoo calls super()).
 */
export function ecAccountParentXmlid(codePrefix: string, templateCode: string): string | null {
  if (templateCode !== 'ec') return null;
  return EC_ACCOUNT_PARENT_XMLIDS[codePrefix] ?? null;
}

export interface EcStockLocationFact {
  readonly id: number;
  /** stock.location.usage. */
  readonly usage: string;
}

/**
 * _get_ec_stock_location (template_ec.py:89-100): inventory-loss locations get
 * ec510112, production locations ec110302. The caller decides whether
 * stock.location exists at all (Odoo returns {} without the model).
 */
export function ecStockLocationValuation(
  locations: readonly EcStockLocationFact[],
): ReadonlyMap<number, string> {
  const valuation = new Map<number, string>();
  for (const location of locations) {
    if (location.usage === 'inventory') valuation.set(location.id, 'ec510112');
    if (location.usage === 'production') valuation.set(location.id, 'ec110302');
  }
  return valuation;
}

function assertEcTemplateTargets(
  defaults: EcChartTemplateDefaults,
  accounts: readonly EcAccountBundleRow[],
  taxes: readonly EcTaxBundleRow[],
  taxGroups: readonly EcTaxGroupBundleRow[],
): void {
  const known: Readonly<Record<EcTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    // base.ec has no EC bundle row of its own; the tax groups declare the
    // Ecuadorian country, so their country codes are the evidence.
    'res.country': new Set(
      taxGroups
        .map((row) => row.countryCode)
        .filter((code): code is string => code !== null)
        .map((code) => `base.${code.toLowerCase()}`),
    ),
  };
  const visit = (where: string, fields: EcTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new EcUserError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts))
    visit(`account.${xmlid}`, fields);
  for (const [xmlid, fields] of Object.entries(defaults.journals))
    visit(`journal.${xmlid}`, fields);
}
