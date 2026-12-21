import {
  PK_ACCOUNTS,
  PK_TAXES,
  PK_TAX_GROUPS,
  type PkAccountBundleRow,
  type PkTaxBundleRow,
  type PkTaxGroupBundleRow,
  type PkTranslatedText,
} from './bundle';
import { PkError } from './errors';

/**
 * Chart-template defaults of l10n_pk template_pk.py as pure data.
 *
 * This module only exposes the mapping a caller applies to res.company (the
 * CompanyAccount sidecar) and account.account rows. Keys are the Prisma field
 * names of those rows; the Odoo source name is the snake_case form of the same
 * field except where the doc comment says otherwise.
 *
 * Odoo keys _get_pk_res_company by self.env.company.id
 * (template_pk.py:15-45); the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type PkTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type PkTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | number | boolean }
  | { readonly kind: 'text'; readonly value: PkTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: PkTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type PkTemplateFieldValues = Readonly<Record<string, PkTemplateDefaultValue>>;

/**
 * The PK template defaults. `company` applies to the loaded company and
 * `accounts` is keyed by the account-module template xmlid.
 */
export interface PkChartTemplateDefaults {
  /** `_get_pk_template_data` `code_digits`: account codes are padded to 7. */
  readonly codeDigits: string;
  /** `_get_pk_res_company`, under Prisma field names. */
  readonly company: PkTemplateFieldValues;
  /** `_get_pk_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, PkTemplateFieldValues>>;
}

const literal = (value: string | number | boolean): PkTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: PkTemplateRefModel, xmlid: string): PkTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const account = (xmlid: string): PkTemplateDefaultValue => ref('account.account', xmlid);
const tax = (xmlid: string): PkTemplateDefaultValue => ref('account.tax', xmlid);

/**
 * Every default of template_pk.py (_get_pk_template_data:9-13,
 * _get_pk_res_company:15-45, _get_pk_account_account:54-69) with its xmlid
 * target. The bundle arguments exist for the fail-closed check: with the
 * shipped PK bundle every target resolves, and a bundle missing one throws a
 * typed `unknown_template_default_target` instead of returning a dangling
 * default.
 */
export function pkChartTemplateDefaults(
  accounts: readonly PkAccountBundleRow[] = PK_ACCOUNTS,
  taxes: readonly PkTaxBundleRow[] = PK_TAXES,
  taxGroups: readonly PkTaxGroupBundleRow[] = PK_TAX_GROUPS,
): PkChartTemplateDefaults {
  const defaults: PkChartTemplateDefaults = {
    codeDigits: '7',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.pk'),
      bankAccountCodePrefix: literal('12501'),
      cashAccountCodePrefix: literal('12501'),
      transferAccountId: account('l10n_pk_1250500'),
      accountDefaultPosReceivableAccountId: account('l10n_pk_1221100'),
      accountJournalSuspenseAccountId: account('l10n_pk_1250400'),
      accountJournalEarlyPayDiscountLossAccountId: account('l10n_pk_8130100'),
      accountJournalEarlyPayDiscountGainAccountId: account('l10n_pk_7110300'),
      defaultCashDifferenceIncomeAccountId: account('l10n_pk_7110400'),
      defaultCashDifferenceExpenseAccountId: account('l10n_pk_8130200'),
      incomeCurrencyExchangeAccountId: account('l10n_pk_7110600'),
      expenseCurrencyExchangeAccountId: account('l10n_pk_6310200'),
      deferredExpenseAccountId: account('l10n_pk_1234000'),
      deferredRevenueAccountId: account('l10n_pk_2110500'),
      accountDiscountExpenseAllocationId: account('l10n_pk_4110300'),
      accountProductionWipAccountId: account('l10n_pk_1210200'),
      fiscalyearLastMonth: literal('6'),
      fiscalyearLastDay: literal(30),
      accountSaleTaxId: tax('pk_sales_tax_gst_18'),
      accountPurchaseTaxId: tax('pk_purchase_tax_gst_18'),
      incomeAccountId: account('l10n_pk_4110100'),
      expenseAccountId: account('l10n_pk_6110100'),
      receivableAccountId: account('l10n_pk_1220100'),
      payableAccountId: account('l10n_pk_2110100'),
      accountStockValuationId: account('l10n_pk_1210100'),
    },
    accounts: {
      l10n_pk_1110300: {
        assetDepreciationAccountId: account('l10n_pk_1110400'),
        assetExpenseAccountId: account('l10n_pk_8110300'),
      },
      l10n_pk_1110500: {
        assetDepreciationAccountId: account('l10n_pk_1110600'),
        assetExpenseAccountId: account('l10n_pk_8110500'),
      },
      l10n_pk_1110700: {
        assetDepreciationAccountId: account('l10n_pk_1110800'),
        assetExpenseAccountId: account('l10n_pk_8110700'),
      },
      l10n_pk_1110900: {
        assetDepreciationAccountId: account('l10n_pk_1111000'),
        assetExpenseAccountId: account('l10n_pk_8110900'),
      },
      l10n_pk_1111100: {
        assetDepreciationAccountId: account('l10n_pk_1111200'),
        assetExpenseAccountId: account('l10n_pk_8111400'),
      },
      l10n_pk_1111300: {
        assetDepreciationAccountId: account('l10n_pk_1111400'),
        assetExpenseAccountId: account('l10n_pk_8111300'),
      },
      l10n_pk_1111500: {
        assetDepreciationAccountId: account('l10n_pk_1111600'),
        assetExpenseAccountId: account('l10n_pk_8111500'),
      },
      l10n_pk_1111700: {
        assetDepreciationAccountId: account('l10n_pk_1111800'),
        assetExpenseAccountId: account('l10n_pk_8111700'),
      },
      l10n_pk_1120100: {
        assetDepreciationAccountId: account('l10n_pk_1120200'),
        assetExpenseAccountId: account('l10n_pk_8120100'),
      },
      l10n_pk_1210100: {
        accountStockVariationId: account('l10n_pk_6110100'),
      },
    },
  };
  assertPkTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

/**
 * `_get_account_parent_xmlid` PK branch (template_pk.py:47-52).
 *
 * For template 'pk' the only mapped prefix is '12501' -> 'l10n_pk_group_125';
 * every other prefix returns null, exactly like the dict `.get` (Odoo does
 * not fall back to super in the PK branch). For another template the source
 * calls super; null here means "let the generic chart-template logic decide".
 */
export function pkAccountParentXmlid(codePrefix: string, templateCode: string): string | null {
  if (templateCode !== 'pk') return null;
  return codePrefix === '12501' ? 'l10n_pk_group_125' : null;
}

function assertPkTemplateTargets(
  defaults: PkChartTemplateDefaults,
  accounts: readonly PkAccountBundleRow[],
  taxes: readonly PkTaxBundleRow[],
  taxGroups: readonly PkTaxGroupBundleRow[],
): void {
  const known: Readonly<Record<PkTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    // base.pk has no bundle row of its own; the tax groups declare the PK
    // country (their country_id is base.pk), so their codes are the evidence.
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: PkTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new PkError(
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
