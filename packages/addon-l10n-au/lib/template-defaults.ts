import {
  AU_ACCOUNTS,
  AU_TAXES,
  AU_TAX_GROUPS,
  type AuAccountBundleRow,
  type AuTaxBundleRow,
  type AuTaxGroupBundleRow,
  type AuTranslatedText,
} from './bundle';
import { AuDataError } from './errors';

/**
 * Chart-template defaults of l10n_au template_au.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company and account.account rows. Keys are the Prisma
 * field names of those rows; the Odoo source name is the snake_case form of
 * the same field.
 *
 * Odoo keys _get_au_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 *
 * Source: l10n_au/models/template_au.py:9-13 (code_digits),
 * :15-40 (res.company), :42-53 (account.account). The file defines no
 * account.journal template.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type AuTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type AuTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | number | boolean }
  | { readonly kind: 'text'; readonly value: AuTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: AuTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type AuTemplateFieldValues = Readonly<Record<string, AuTemplateDefaultValue>>;

/** The AU template defaults: the loaded company and per-account rows. */
export interface AuChartTemplateDefaults {
  /** `_get_au_template_data` `code_digits`: account codes are 5 digits. */
  readonly codeDigits: string;
  /** `_get_au_res_company`: 20 fields of the loaded company. */
  readonly company: AuTemplateFieldValues;
  /** `_get_au_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, AuTemplateFieldValues>>;
}

const literal = (value: string | number | boolean): AuTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: AuTemplateRefModel, xmlid: string): AuTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_au.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped AU bundle every target
 * resolves, and a bundle missing one throws instead of returning a dangling
 * default.
 */
export function auChartTemplateDefaults(
  accounts: readonly AuAccountBundleRow[] = AU_ACCOUNTS,
  taxes: readonly AuTaxBundleRow[] = AU_TAXES,
  taxGroups: readonly AuTaxGroupBundleRow[] = AU_TAX_GROUPS,
): AuChartTemplateDefaults {
  const defaults: AuChartTemplateDefaults = {
    codeDigits: '5',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.au'),
      bankAccountCodePrefix: literal('1111'),
      cashAccountCodePrefix: literal('1113'),
      transferAccountCodePrefix: literal('11170'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'au_11201'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'au_61640'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'au_61630'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'au_61610'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'au_61620'),
      fiscalyearLastMonth: literal('6'),
      fiscalyearLastDay: literal(30),
      accountSaleTaxId: ref('account.tax', 'au_tax_sale_10'),
      accountPurchaseTaxId: ref('account.tax', 'au_tax_purchase_10_service'),
      incomeAccountId: ref('account.account', 'au_41110'),
      expenseAccountId: ref('account.account', 'au_51110'),
      receivableAccountId: ref('account.account', 'au_11200'),
      payableAccountId: ref('account.account', 'au_21200'),
      accountStockValuationId: ref('account.account', 'au_11310'),
      stockAccountProductionCostId: ref('account.account', 'au_11350'),
    },
    accounts: {
      au_11310: { accountStockVariationId: ref('account.account', 'au_51110') },
      au_13120: {
        assetDepreciationAccountId: ref('account.account', 'au_13130'),
        assetExpenseAccountId: ref('account.account', 'au_61500'),
      },
      au_13140: {
        assetDepreciationAccountId: ref('account.account', 'au_13150'),
        assetExpenseAccountId: ref('account.account', 'au_61500'),
      },
      au_13160: {
        assetDepreciationAccountId: ref('account.account', 'au_13170'),
        assetExpenseAccountId: ref('account.account', 'au_61500'),
      },
      au_13210: {
        assetDepreciationAccountId: ref('account.account', 'au_13220'),
        assetExpenseAccountId: ref('account.account', 'au_61500'),
      },
      au_13310: {
        assetDepreciationAccountId: ref('account.account', 'au_13320'),
        assetExpenseAccountId: ref('account.account', 'au_61500'),
      },
      au_13410: {
        assetDepreciationAccountId: ref('account.account', 'au_13420'),
        assetExpenseAccountId: ref('account.account', 'au_61500'),
      },
      au_13430: {
        assetDepreciationAccountId: ref('account.account', 'au_13440'),
        assetExpenseAccountId: ref('account.account', 'au_61500'),
      },
      au_13450: {
        assetDepreciationAccountId: ref('account.account', 'au_13460'),
        assetExpenseAccountId: ref('account.account', 'au_61500'),
      },
      au_13470: {
        assetDepreciationAccountId: ref('account.account', 'au_13480'),
        assetExpenseAccountId: ref('account.account', 'au_61500'),
      },
    },
  };
  assertAuTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertAuTemplateTargets(
  defaults: AuChartTemplateDefaults,
  accounts: readonly AuAccountBundleRow[],
  taxes: readonly AuTaxBundleRow[],
  taxGroups: readonly AuTaxGroupBundleRow[],
): void {
  // base.au has no AU bundle row of its own; the tax groups declare the AU
  // country (their country_id is base.au), so their codes are the evidence.
  const known: Readonly<Record<AuTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${(row.countryCode ?? '').toLowerCase()}`)),
  };
  const visit = (where: string, fields: AuTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new AuDataError(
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
