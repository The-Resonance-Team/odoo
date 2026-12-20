import {
  AT_ACCOUNTS,
  AT_TAXES,
  AT_TAX_GROUPS,
  type AtAccountBundleRow,
  type AtTaxBundleRow,
  type AtTaxGroupBundleRow,
  type AtTranslatedText,
} from './bundle';
import { AtLoadError } from './errors';

/**
 * Chart-template defaults of l10n_at template_at.py as pure data.
 *
 * The mapping is not a writer: a caller applies `company` to the Company row,
 * `companyAccount` to its CompanyAccount sidecar, and `accounts` to
 * account.account rows. Keys are the Prisma field names; the Odoo source name
 * is the snake_case form of the same field. Odoo keys _get_at_res_company by
 * self.env.company.id; the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type AtTemplateRefModel =
  | 'account.account'
  | 'account.tax'
  | 'res.country'
  | 'ir.ui.view'
  | 'report.paperformat';

/** One value of a chart-template default. */
export type AtTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: AtTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: AtTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type AtTemplateFieldValues = Readonly<Record<string, AtTemplateDefaultValue>>;

export interface AtChartTemplateDefaults {
  /** `_get_at_template_data` `visible` (template_at.py:9-14). */
  readonly visible: boolean;
  /** `_get_at_template_data` `code_digits`: account codes are padded to 4. */
  readonly codeDigits: string;
  /**
   * `_get_at_res_company` fields stored on the Company row
   * (template_at.py:16-39): paperformat_id and external_report_layout_id are
   * columns of Company in the pinned schema.
   */
  readonly company: AtTemplateFieldValues;
  /** `_get_at_res_company` fields stored on the CompanyAccount sidecar. */
  readonly companyAccount: AtTemplateFieldValues;
  /** `_get_at_account_account`, keyed by account xmlid (template_at.py:48-55). */
  readonly accounts: Readonly<Record<string, AtTemplateFieldValues>>;
}

const literal = (value: string | boolean): AtTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: AtTemplateRefModel, xmlid: string): AtTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_at.py with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped Austrian
 * bundle every account, tax and country target resolves, and a bundle
 * missing one throws a typed `unknown_template_default_target` instead of
 * returning a dangling default. ir.ui.view and report.paperformat targets
 * belong to l10n_din5008 and are recorded, not checked.
 */
export function atChartTemplateDefaults(
  accounts: readonly AtAccountBundleRow[] = AT_ACCOUNTS,
  taxes: readonly AtTaxBundleRow[] = AT_TAXES,
  taxGroups: readonly AtTaxGroupBundleRow[] = AT_TAX_GROUPS,
): AtChartTemplateDefaults {
  const defaults: AtChartTemplateDefaults = {
    visible: true,
    codeDigits: '4',
    company: {
      // template_at.py:29-30: l10n_din5008 data, owned by another addon.
      externalReportLayoutId: ref('ir.ui.view', 'l10n_din5008.external_layout_din5008'),
      paperformatId: ref('report.paperformat', 'l10n_din5008.paperformat_euro_din'),
    },
    companyAccount: {
      accountFiscalCountryId: ref('res.country', 'base.at'),
      bankAccountCodePrefix: literal('280'),
      cashAccountCodePrefix: literal('270'),
      transferAccountCodePrefix: literal('288'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'chart_at_template_2099'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'chart_at_template_4860'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'chart_at_template_7860'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'chart_at_template_5800'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'chart_at_template_8350'),
      accountSaleTaxId: ref('account.tax', 'account_tax_template_sales_20_code022'),
      accountPurchaseTaxId: ref('account.tax', 'account_tax_template_purchase_20_code060'),
      incomeAccountId: ref('account.account', 'chart_at_template_4000'),
      expenseAccountId: ref('account.account', 'chart_at_template_5010'),
      receivableAccountId: ref('account.account', 'chart_at_template_2000'),
      payableAccountId: ref('account.account', 'chart_at_template_3300'),
      accountStockValuationId: ref('account.account', 'chart_at_template_1600'),
    },
    accounts: {
      chart_at_template_1600: {
        accountStockExpenseId: ref('account.account', 'chart_at_template_5010'),
        accountStockVariationId: ref('account.account', 'chart_at_template_5880'),
      },
    },
  };
  assertAtTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertAtTemplateTargets(
  defaults: AtChartTemplateDefaults,
  accounts: readonly AtAccountBundleRow[],
  taxes: readonly AtTaxBundleRow[],
  taxGroups: readonly AtTaxGroupBundleRow[],
): void {
  // base.at has no Austrian bundle row of its own; the tax groups declare the
  // AT country (their country_id is base.at), so their codes are the evidence.
  const known: Readonly<
    Record<'account.account' | 'account.tax' | 'res.country', ReadonlySet<string>>
  > = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: AtTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'ir.ui.view' || value.model === 'report.paperformat') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new AtLoadError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  visit('companyAccount', defaults.companyAccount);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
}
