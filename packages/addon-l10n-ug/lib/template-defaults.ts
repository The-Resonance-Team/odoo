import {
  UG_ACCOUNTS,
  UG_FISCAL_POSITIONS,
  UG_TAX_GROUPS,
  UG_TAXES,
  type UgAccountBundleRow,
  type UgFiscalPositionBundleRow,
  type UgTaxBundleRow,
  type UgTaxGroupBundleRow,
  type UgTranslatedText,
} from './bundle';

/**
 * Chart-template defaults of l10n_ug models/template_ug.py as pure data.
 *
 * The mapping is what a chart loader applies to res.company, account.account
 * and account.journal rows; keys are the Odoo field names. Odoo keys
 * _get_ug_res_company by self.env.company.id, so the company id is the
 * caller's, not part of this data.
 *
 * template_ug.py:8-10 returns an empty dict from _get_ug_template_data, so the
 * template declares no code_digits: Odoo's default 6 applies
 * (account/models/chart_template.py:462, :549).
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type UgTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type UgTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: UgTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: UgTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type UgTemplateFieldValues = Readonly<Record<string, UgTemplateDefaultValue>>;

/** The UG template defaults: company fields plus per-account overrides. */
export interface UgChartTemplateDefaults {
  /** Odoo's code_digits default: _get_ug_template_data returns {}. */
  readonly codeDigits: string;
  /** _get_ug_res_company (template_ug.py:12-37). */
  readonly company: UgTemplateFieldValues;
  /** _get_ug_account_account (template_ug.py:39-44), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, UgTemplateFieldValues>>;
}

/** Raised when a default references a chart record the bundle does not carry. */
export class UgTemplateTargetError extends Error {
  constructor(
    readonly model: UgTemplateRefModel,
    readonly xmlid: string,
    readonly where: string,
  ) {
    super(`unknown template default target: ${where} -> ${model} ${xmlid}`);
    this.name = 'UgTemplateTargetError';
  }
}

const literal = (value: string | boolean): UgTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: UgTemplateRefModel, xmlid: string): UgTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const accountRef = (xmlid: string): UgTemplateDefaultValue => ref('account.account', xmlid);

/**
 * Every default of template_ug.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped UG bundle every target
 * resolves, and a bundle missing one throws UgTemplateTargetError instead of
 * returning a dangling default.
 */
export function ugChartTemplateDefaults(
  accounts: readonly UgAccountBundleRow[] = UG_ACCOUNTS,
  taxes: readonly UgTaxBundleRow[] = UG_TAXES,
  taxGroups: readonly UgTaxGroupBundleRow[] = UG_TAX_GROUPS,
  fiscalPositions: readonly UgFiscalPositionBundleRow[] = UG_FISCAL_POSITIONS,
): UgChartTemplateDefaults {
  const defaults: UgChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.ug'),
      bankAccountCodePrefix: literal('3528'),
      cashAccountCodePrefix: literal('3528'),
      transferAccountCodePrefix: literal('3528'),
      accountDefaultPosReceivableAccountId: accountRef('3528'),
      incomeCurrencyExchangeAccountId: accountRef('221018'),
      expenseCurrencyExchangeAccountId: accountRef('221018'),
      accountJournalEarlyPayDiscountLossAccountId: accountRef('221019'),
      accountJournalEarlyPayDiscountGainAccountId: accountRef('191001'),
      accountSaleTaxId: ref('account.tax', 'sale_vat_18'),
      accountPurchaseTaxId: ref('account.tax', 'purchase_vat_18'),
      fiscalyearLastDay: literal('30'),
      fiscalyearLastMonth: literal('6'),
      deferredExpenseAccountId: accountRef('352809'),
      deferredRevenueAccountId: accountRef('411726'),
      expenseAccountId: accountRef('2240'),
      incomeAccountId: accountRef('1420'),
      receivableAccountId: accountRef('3528'),
      payableAccountId: accountRef('4117'),
      accountStockValuationId: accountRef('320114'),
    },
    accounts: {
      '320114': { accountStockVariationId: accountRef('2291') },
    },
  };
  assertUgTemplateTargets(defaults, accounts, taxes, taxGroups, fiscalPositions);
  return defaults;
}

function assertUgTemplateTargets(
  defaults: UgChartTemplateDefaults,
  accounts: readonly UgAccountBundleRow[],
  taxes: readonly UgTaxBundleRow[],
  taxGroups: readonly UgTaxGroupBundleRow[],
  fiscalPositions: readonly UgFiscalPositionBundleRow[],
): void {
  // The bundle carries no res.country rows; the UG country code on the tax
  // groups and fiscal positions is the evidence for base.ug.
  const countryCodes = new Set([
    ...taxGroups.map((group) => group.countryCode),
    ...fiscalPositions.flatMap((fp) => (fp.countryCode === null ? [] : [fp.countryCode])),
  ]);
  const known: Readonly<Record<UgTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set([...countryCodes].map((code) => `base.${code.toLowerCase()}`)),
  };
  const visit = (where: string, fields: UgTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new UgTemplateTargetError(value.model, value.xmlid, `${where}.${field}`);
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
}
