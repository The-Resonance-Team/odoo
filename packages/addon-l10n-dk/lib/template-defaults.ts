import {
  DK_ACCOUNTS,
  DK_ACCOUNT_TAGS,
  DK_TAXES,
  DK_TAX_GROUPS,
  type DkAccountBundleRow,
  type DkAccountTagBundleRow,
  type DkTaxBundleRow,
  type DkTaxGroupBundleRow,
  type DkTranslatedText,
} from './bundle';

/**
 * Chart-template defaults of l10n_dk/models/template_dk.py as pure data
 * (template_dk.py:10-46).
 *
 * No loader is ported: the data files' ORM loading is out of scope. Keys are
 * the Odoo source field names verbatim, because no Prisma column mapping is
 * claimed without a loader. `_get_dk_res_company` keys its mapping by
 * self.env.company.id (template_dk.py:19); the mapping targets the company
 * being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type DkTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type DkTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: DkTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: DkTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type DkTemplateFieldValues = Readonly<Record<string, DkTemplateDefaultValue>>;

/** The DK template defaults (template_dk.py:10-40). */
export interface DkChartTemplateDefaults {
  /** `_get_dk_template_data` `code_digits`: account codes are six digits. */
  readonly codeDigits: string;
  /** `_get_dk_res_company` (template_dk.py:16-40). */
  readonly company: DkTemplateFieldValues;
}

const literal = (value: string | boolean): DkTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: DkTemplateRefModel, xmlid: string): DkTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_dk.py (10-40). The bundle arguments exist for the
 * fail-closed check: with the shipped DK bundle every target resolves, and a
 * bundle missing one throws instead of returning a dangling default.
 */
export function dkChartTemplateDefaults(
  accounts: readonly DkAccountBundleRow[] = DK_ACCOUNTS,
  taxes: readonly DkTaxBundleRow[] = DK_TAXES,
  taxGroups: readonly DkTaxGroupBundleRow[] = DK_TAX_GROUPS,
): DkChartTemplateDefaults {
  const defaults: DkChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.dk'),
      bankAccountCodePrefix: literal('6480'),
      cashAccountCodePrefix: literal('6470'),
      transferAccountId: ref('account.account', 'dk_coa_64809'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'dk_coa_6190'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'dk_coa_3610'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'dk_coa_3610'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'dk_coa_36901'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'dk_coa_35301'),
      accountSaleTaxId: ref('account.tax', 'tax_s1'),
      accountPurchaseTaxId: ref('account.tax', 'tax_k1'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'dk_coa_2720'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'dk_coa_2720'),
      expenseAccountId: ref('account.account', 'dk_coa_1610'),
      incomeAccountId: ref('account.account', 'dk_coa_1010'),
      receivableAccountId: ref('account.account', 'dk_coa_6190'),
      payableAccountId: ref('account.account', 'dk_coa_7440'),
      restrictiveAuditTrail: literal(true),
    },
  };
  assertDkTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

/**
 * `_setup_utility_bank_accounts` (template_dk.py:42-46): on the DK template the
 * suspense and transfer accounts carry the 6480 tag; other templates keep the
 * base behavior, which this port does not claim. Returns the tag xmlid to set
 * on both accounts, or null.
 */
export function utilityBankAccountTag(
  templateCode: string,
  tags: readonly DkAccountTagBundleRow[] = DK_ACCOUNT_TAGS,
): string | null {
  if (templateCode !== 'dk') return null;
  const xmlid = 'l10n_dk.account_tag_6480';
  if (!tags.some((tag) => tag.xmlid === 'account_tag_6480')) {
    throw new Error(`unknown_template_default_target: ${xmlid}`);
  }
  return xmlid;
}

function assertDkTemplateTargets(
  defaults: DkChartTemplateDefaults,
  accounts: readonly DkAccountBundleRow[],
  taxes: readonly DkTaxBundleRow[],
  taxGroups: readonly DkTaxGroupBundleRow[],
): void {
  // base.dk has no DK bundle row of its own; the tax groups declare the DK
  // country (their country_id is base.dk), so their codes are the evidence.
  const known: Readonly<Record<DkTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new Error(
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
