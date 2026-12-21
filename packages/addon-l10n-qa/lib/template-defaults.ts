import { QA_ACCOUNTS, type QaAccountBundleRow, type QaTranslatedText } from './bundle';
import { QaTemplateError } from './errors';
import { qaAccountPath } from './accounts';
import { QA_CODE_DIGITS, QA_COUNTRY_XMLID } from './template';

/**
 * Chart-template defaults of l10n_qa template_qa.py as pure data.
 *
 * The mapping is the one a caller applies to res.company (the Company and
 * CompanyAccount sidecars), account.account and res.country rows. Keys are the
 * Prisma field names of those rows; the Odoo source name is the snake_case form
 * of the same field except where a doc comment says otherwise.
 *
 * Odoo keys _get_qa_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type QaTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type QaTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: QaTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: QaTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type QaTemplateFieldValues = Readonly<Record<string, QaTemplateDefaultValue>>;

/**
 * The QA template defaults. `company` applies to the loaded company and
 * `accounts` is keyed by account-module template xmlid.
 */
export interface QaChartTemplateDefaults {
  /** `_get_qa_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /**
   * `_get_qa_res_company` (template_qa.py:14-39). `deferredExpenseAccountId`
   * and `deferredRevenueAccountId` have no column anywhere in the pinned
   * schema, and `stockAccountProductionCostId` lives on the mrp_account
   * CompanyMrpAccount sidecar, not on CompanyAccount.
   */
  readonly company: QaTemplateFieldValues;
  /** `_get_qa_account_account` (template_qa.py:41-47), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, QaTemplateFieldValues>>;
}

const ref = (model: QaTemplateRefModel, xmlid: string): QaTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const literal = (value: string | boolean): QaTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

/**
 * Every default of template_qa.py with its xmlid target. The accounts argument
 * exists for the fail-closed check: with the shipped QA bundle every account
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function qaChartTemplateDefaults(
  accounts: readonly QaAccountBundleRow[] = QA_ACCOUNTS,
): QaChartTemplateDefaults {
  const defaults: QaChartTemplateDefaults = {
    codeDigits: QA_CODE_DIGITS,
    company: {
      // template_qa.py:18-37, one key per line in source order.
      accountFiscalCountryId: ref('res.country', 'base.qa'),
      bankAccountCodePrefix: literal('1000'),
      cashAccountCodePrefix: literal('1009'),
      transferAccountCodePrefix: literal('1001'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'qa_account_100202'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'qa_account_400301'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'qa_account_500903'),
      accountJournalSuspenseAccountId: ref('account.account', 'qa_account_100102'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'qa_account_501107'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'qa_account_400304'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'qa_account_400302'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'qa_account_500909'),
      deferredExpenseAccountId: ref('account.account', 'qa_account_100416'),
      deferredRevenueAccountId: ref('account.account', 'qa_account_200401'),
      expenseAccountId: ref('account.account', 'qa_account_500101'),
      incomeAccountId: ref('account.account', 'qa_account_400101'),
      receivableAccountId: ref('account.account', 'qa_account_100201'),
      payableAccountId: ref('account.account', 'qa_account_200101'),
      accountStockValuationId: ref('account.account', 'qa_account_100502'),
      stockAccountProductionCostId: ref('account.account', 'qa_account_100505'),
    },
    accounts: {
      qa_account_100502: {
        accountStockVariationId: ref('account.account', 'qa_account_500101'),
      },
    },
  };
  assertQaTemplateTargets(defaults, accounts);
  return defaults;
}

/**
 * The accounts a QA chart load must create for the template defaults, in
 * creation order (every parent before its children, account_account.py:134-142,
 * :406-409). It is the transitive parent closure of every account the defaults
 * reference, deduplicated; with the shipped bundle it is a fixed set.
 */
export function qaTemplateAccountClosure(
  accounts: readonly QaAccountBundleRow[] = QA_ACCOUNTS,
): readonly QaAccountBundleRow[] {
  const defaults = qaChartTemplateDefaults(accounts);
  const referenced = new Set<string>();
  const collect = (fields: QaTemplateFieldValues): void => {
    for (const value of Object.values(fields)) {
      if (value.kind === 'ref' && value.model === 'account.account') {
        referenced.add(value.xmlid);
      }
    }
  };
  collect(defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    referenced.add(xmlid);
    collect(fields);
  }
  const ordered: QaAccountBundleRow[] = [];
  const seen = new Set<string>();
  for (const xmlid of referenced) {
    for (const row of qaAccountPath(xmlid, accounts)) {
      if (seen.has(row.xmlid)) continue;
      seen.add(row.xmlid);
      ordered.push(row);
    }
  }
  return ordered;
}

function assertQaTemplateTargets(
  defaults: QaChartTemplateDefaults,
  accounts: readonly QaAccountBundleRow[],
): void {
  const knownAccounts = new Set(accounts.map((row) => row.xmlid));
  const visit = (where: string, fields: QaTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      // res.country has no row in this addon's data; the only country the
      // template may point at is the chart's fiscal country.
      if (value.model === 'res.country' && value.xmlid !== QA_COUNTRY_XMLID) {
        throw new QaTemplateError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> res.country ${value.xmlid}`,
        );
      }
      if (value.model === 'account.account' && !knownAccounts.has(value.xmlid)) {
        throw new QaTemplateError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> account.account ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    if (!knownAccounts.has(xmlid)) {
      throw new QaTemplateError(
        'unknown_template_default_target',
        `unknown_template_default_target: account.${xmlid} -> account.account ${xmlid}`,
      );
    }
    visit(`account.${xmlid}`, fields);
  }
}
