import {
  LT_ACCOUNTS,
  LT_TAXES,
  LT_TAX_GROUPS,
  LT_TAGS,
  type LtAccountBundleRow,
  type LtTagBundleRow,
  type LtTaxBundleRow,
  type LtTaxGroupBundleRow,
  type LtTranslatedText,
} from './bundle';

/**
 * Chart-template defaults of l10n_lt template_lt.py as pure data.
 *
 * There is no database loader in this package: this module only exposes the
 * mapping a caller would apply to res.company and account.account rows. Keys
 * are Odoo field names (the source sets them directly); the doc comments name
 * the Odoo method each row comes from.
 *
 * Odoo keys _get_lt_res_company by self.env.company.id
 * (template_lt.py:15-37); the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type LtTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type LtTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: LtTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: LtTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type LtTemplateFieldValues = Readonly<Record<string, LtTemplateDefaultValue>>;

/** The LT template defaults. */
export interface LtChartTemplateDefaults {
  /** _get_lt_template_data code_digits (template_lt.py:9-13): codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_lt_res_company (template_lt.py:15-37). */
  readonly company: LtTemplateFieldValues;
  /** _get_lt_account_account (template_lt.py:49-56), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, LtTemplateFieldValues>>;
}

const literal = (value: string | boolean): LtTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: LtTemplateRefModel, xmlid: string): LtTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_lt.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped LT bundle every target
 * resolves, and a bundle missing one throws instead of returning a dangling
 * default.
 */
export function ltChartTemplateDefaults(
  accounts: readonly LtAccountBundleRow[] = LT_ACCOUNTS,
  taxes: readonly LtTaxBundleRow[] = LT_TAXES,
  taxGroups: readonly LtTaxGroupBundleRow[] = LT_TAX_GROUPS,
): LtChartTemplateDefaults {
  const defaults: LtChartTemplateDefaults = {
    // _get_lt_template_data, template_lt.py:9-13.
    codeDigits: '6',
    // _get_lt_res_company, template_lt.py:15-37.
    company: {
      anglo_saxon_accounting: literal(true),
      account_fiscal_country_id: ref('res.country', 'base.lt'),
      bank_account_code_prefix: literal('271'),
      cash_account_code_prefix: literal('272'),
      transfer_account_code_prefix: literal('273'),
      account_default_pos_receivable_account_id: ref(
        'account.account',
        'account_account_template_2411',
      ),
      income_currency_exchange_account_id: ref('account.account', 'account_account_template_5803'),
      expense_currency_exchange_account_id: ref('account.account', 'account_account_template_6803'),
      account_journal_early_pay_discount_loss_account_id: ref(
        'account.account',
        'account_account_template_509',
      ),
      account_journal_early_pay_discount_gain_account_id: ref(
        'account.account',
        'account_account_template_6209',
      ),
      account_sale_tax_id: ref('account.tax', 'account_tax_template_sales_21'),
      account_purchase_tax_id: ref('account.tax', 'account_tax_template_purchase_21'),
      expense_account_id: ref('account.account', 'account_account_template_6000'),
      income_account_id: ref('account.account', 'account_account_template_5000'),
      receivable_account_id: ref('account.account', 'account_account_template_2410'),
      payable_account_id: ref('account.account', 'account_account_template_4430'),
      account_stock_valuation_id: ref('account.account', 'account_account_template_2010'),
    },
    // _get_lt_account_account, template_lt.py:49-56.
    accounts: {
      account_account_template_2010: {
        account_stock_expense_id: ref('account.account', 'account_account_template_6208'),
        account_stock_variation_id: ref('account.account', 'account_account_template_6005'),
      },
    },
  };
  assertLtTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertLtTemplateTargets(
  defaults: LtChartTemplateDefaults,
  accounts: readonly LtAccountBundleRow[],
  taxes: readonly LtTaxBundleRow[],
  taxGroups: readonly LtTaxGroupBundleRow[],
): void {
  // base.lt has no LT bundle row of its own; the tax groups declare the LT
  // country (their country_id is base.lt), so their codes are the evidence.
  const known: Readonly<Record<LtTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: LtTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new Error(
          `unknown template default target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
}

/** Company fields _setup_utility_bank_accounts tags for template 'lt'. */
export type LtUtilityBankAccountField =
  | 'account_journal_suspense_account_id'
  | 'transfer_account_id'
  | 'default_cash_difference_income_account_id'
  | 'default_cash_difference_expense_account_id';

/** The cash tag shared by the suspense and transfer accounts. */
export const LT_CASH_EQUIVALENTS_TAG_XMLID = 'l10n_lt.account_account_tag_b_4';

/** The operating-results tag shared by the cash-difference accounts. */
export const LT_OTHER_OPERATING_RESULTS_TAG_XMLID =
  'l10n_lt.account_account_tag_6_other_operating_results';

/**
 * _setup_utility_bank_accounts (template_lt.py:38-47) for template 'lt': the
 * suspense and transfer accounts get the cash tag, the cash-difference income
 * and expense accounts get the other-operating-results tag. Any other template
 * code leaves the accounts untouched, so the result is null.
 */
export function ltUtilityBankAccountTags(
  templateCode: string,
): Readonly<Record<LtUtilityBankAccountField, readonly string[]>> | null {
  if (templateCode !== 'lt') return null;
  return {
    account_journal_suspense_account_id: [LT_CASH_EQUIVALENTS_TAG_XMLID],
    transfer_account_id: [LT_CASH_EQUIVALENTS_TAG_XMLID],
    default_cash_difference_income_account_id: [LT_OTHER_OPERATING_RESULTS_TAG_XMLID],
    default_cash_difference_expense_account_id: [LT_OTHER_OPERATING_RESULTS_TAG_XMLID],
  };
}

/**
 * _prepare_liquidity_account_vals (account_journal.py:7-19): a new bank or cash
 * account gets the cash tag when the company's fiscal country is Lithuania.
 * Returns the tag xmlids to append to tag_ids; empty for any other country
 * (Odoo returns the super() values unchanged).
 */
export function ltLiquidityAccountTagXmlids(
  companyFiscalCountryCode: string | null,
): readonly string[] {
  return companyFiscalCountryCode === 'LT' ? [LT_CASH_EQUIVALENTS_TAG_XMLID] : [];
}

/**
 * The tag rows the liquidity helpers reference, resolved against the tag
 * bundle: a missing tag fails closed instead of returning a dangling xmlid.
 */
export function ltReferencedTagRows(
  tags: readonly LtTagBundleRow[] = LT_TAGS,
): readonly LtTagBundleRow[] {
  const bare = (xmlid: string): string => xmlid.slice('l10n_lt.'.length);
  return [LT_CASH_EQUIVALENTS_TAG_XMLID, LT_OTHER_OPERATING_RESULTS_TAG_XMLID].map((xmlid) => {
    const row = tags.find((tag) => tag.xmlid === bare(xmlid));
    if (!row) throw new Error(`unknown tag ${xmlid}`);
    return row;
  });
}
