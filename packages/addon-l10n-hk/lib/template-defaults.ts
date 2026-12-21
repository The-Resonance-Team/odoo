import { HK_ACCOUNTS, HK_TAGS, type HkAccountBundleRow, type HkTagBundleRow } from './bundle';
import { HkPortError } from './errors';

/**
 * Chart-template defaults of l10n_hk template_hk.py as pure data.
 *
 * The ORM loader is out of scope: this module only exposes the mapping a
 * caller applies to res.company (the Company/CompanyAccount sidecars),
 * account.account and account.journal rows. Keys are the Prisma field names of
 * those rows; the Odoo source name is the camelCase form of the same field.
 *
 * Odoo keys _get_hk_res_company by self.env.company.id (template_hk.py:16-41);
 * the mapping targets the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type HkTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type HkTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | {
      readonly kind: 'ref';
      readonly model: HkTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type HkTemplateFieldValues = Readonly<Record<string, HkTemplateDefaultValue>>;

/**
 * The HK template defaults. `company` applies to the loaded company,
 * `accounts` and `journals` are keyed by their template xmlid (the journal key
 * is Odoo's generic `bank` journal, not an HK bundle row).
 */
export interface HkChartTemplateDefaults {
  /** `_get_hk_template_data` `code_digits`: account codes are six digits. */
  readonly codeDigits: string;
  /** `_get_hk_res_company` (template_hk.py:15-41). */
  readonly company: HkTemplateFieldValues;
  /** `_get_hk_account_account` (template_hk.py:60-79), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, HkTemplateFieldValues>>;
  /** `_get_hk_account_journal` (template_hk.py:52-58). */
  readonly journals: Readonly<Record<string, HkTemplateFieldValues>>;
}

const literal = (value: string | boolean): HkTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: HkTemplateRefModel, xmlid: string): HkTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Code prefix to parent xmlid override of `_get_account_parent_xmlid`
 * (template_hk.py:43-50): the HK bank, cash and transfer code prefixes are all
 * children of the 110000 cash parent. Other prefixes and templates fall back
 * to the base implementation.
 */
export const HK_ACCOUNT_PARENT_XMLIDS: Readonly<Record<string, string>> = Object.freeze({
  '11010': 'l10n_hk_110000',
  '11020': 'l10n_hk_110000',
  '11070': 'l10n_hk_110000',
});

/**
 * `_get_account_parent_xmlid` (template_hk.py:43-50). Returns undefined where
 * Odoo delegates to super() (another template, or a prefix with no override).
 */
export function hkAccountParentXmlid(codePrefix: string, templateCode: string): string | undefined {
  return templateCode === 'hk' ? HK_ACCOUNT_PARENT_XMLIDS[codePrefix] : undefined;
}

/**
 * Every default of template_hk.py (79 lines) with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped HK bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function hkChartTemplateDefaults(
  accounts: readonly HkAccountBundleRow[] = HK_ACCOUNTS,
  tags: readonly HkTagBundleRow[] = HK_TAGS,
): HkChartTemplateDefaults {
  const defaults: HkChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      angloSaxonAccounting: literal(true),
      receivableAccountId: ref('account.account', 'l10n_hk_120100'),
      payableAccountId: ref('account.account', 'l10n_hk_220100'),
      accountFiscalCountryId: ref('res.country', 'base.hk'),
      bankAccountCodePrefix: literal('11010'),
      cashAccountCodePrefix: literal('11020'),
      transferAccountCodePrefix: literal('11070'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_hk_120200'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_hk_420300'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_hk_529400'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_hk_110400'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_hk_529500'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_hk_420400'),
      incomeAccountId: ref('account.account', 'l10n_hk_410100'),
      expenseAccountId: ref('account.account', 'l10n_hk_510100'),
      transferAccountId: ref('account.account', 'l10n_hk_110700'),
      accountStockValuationId: ref('account.account', 'l10n_hk_130100'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_hk_999002'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_hk_999001'),
      deferredExpenseAccountId: ref('account.account', 'l10n_hk_125300'),
      deferredRevenueAccountId: ref('account.account', 'l10n_hk_210200'),
    },
    accounts: {
      l10n_hk_130100: {
        accountStockVariationId: ref('account.account', 'l10n_hk_511000'),
      },
      l10n_hk_150100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_150110'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_650100'),
      },
      l10n_hk_150200: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_150210'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_650200'),
      },
      l10n_hk_150300: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_150310'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_650300'),
      },
      l10n_hk_150400: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_150410'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_650400'),
      },
      l10n_hk_150500: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_150510'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_650500'),
      },
      l10n_hk_150600: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_150610'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_650600'),
      },
      l10n_hk_155100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_155110'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_650700'),
      },
      l10n_hk_155200: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_155210'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_650800'),
      },
      l10n_hk_155300: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_155310'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_650900'),
      },
      l10n_hk_160100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_160110'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_651000'),
      },
      l10n_hk_160200: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_160210'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_651100'),
      },
      l10n_hk_160300: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_160310'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_651200'),
      },
      l10n_hk_160400: {
        assetDepreciationAccountId: ref('account.account', 'l10n_hk_160410'),
        assetExpenseAccountId: ref('account.account', 'l10n_hk_651300'),
      },
    },
    journals: {
      bank: { defaultAccountId: ref('account.account', 'l10n_hk_110100') },
    },
  };
  assertHkTemplateTargets(defaults, accounts, tags);
  return defaults;
}

function assertHkTemplateTargets(
  defaults: HkChartTemplateDefaults,
  accounts: readonly HkAccountBundleRow[],
  tags: readonly HkTagBundleRow[],
): void {
  // base.hk has no HK bundle row of its own; the tags declare the HK country
  // (their country_id is base.hk), so their codes are the evidence.
  const known: Readonly<Record<HkTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(tags.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: HkTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new HkPortError(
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
  for (const [xmlid, fields] of Object.entries(defaults.journals)) {
    visit(`journal.${xmlid}`, fields);
  }
}
