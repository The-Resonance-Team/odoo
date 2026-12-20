import { PA_ACCOUNTS, type PaAccountRow } from './accounts';
import { PA_COUNTRY_CODE } from './country';
import { PA_TAXES, type PaTaxRow } from './taxes';

/**
 * Chart-template defaults of l10n_pa models/template_pa.py:9-50 as pure data
 * (the same shape as the VN defaults in packages/addon-l10n-vn).
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company (CompanyAccount), account.account and
 * account.journal rows. Keys are the Prisma field names of those rows; the
 * Odoo source name is the snake_case form of the same field except where the
 * doc comment says otherwise.
 *
 * Odoo keys _get_pa_res_company by self.env.company.id (template_pa.py:18);
 * the mapping targets the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type PaTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type PaTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: PaTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type PaTemplateFieldValues = Readonly<Record<string, PaTemplateDefaultValue>>;

/** The Panama template defaults. */
export interface PaChartTemplateDefaults {
  /** _get_pa_template_data: account codes are padded to 9 digits. */
  readonly codeDigits: string;
  /** _get_pa_res_company, applied to the loaded company. */
  readonly company: PaTemplateFieldValues;
  /**
   * _get_pa_account_account, keyed by account xmlid. The two fields have no
   * column in the pinned schema (pkg-db has no asset depreciation/expense
   * account fields on account.account), so they are a declared storage gap.
   */
  readonly accounts: Readonly<Record<string, PaTemplateFieldValues>>;
}

const literal = (value: string | boolean): PaTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: PaTemplateRefModel, xmlid: string): PaTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/** The 8 asset accounts that receive the shared depreciation mapping. */
const PA_ASSET_ACCOUNT_XMLIDS = [
  '1_2_02_01',
  '1_2_02_02',
  '1_2_02_03',
  '1_2_02_04',
  '1_2_02_05',
  '1_2_02_07',
  '1_2_02_08',
  '1_2_02_09',
] as const;

/**
 * Every default of template_pa.py with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped PA data every
 * target resolves, and a bundle missing one throws instead of returning a
 * dangling default.
 */
export function paChartTemplateDefaults(
  accounts: readonly PaAccountRow[] = PA_ACCOUNTS,
  taxes: readonly PaTaxRow[] = PA_TAXES,
): PaChartTemplateDefaults {
  const accountDefaults = {
    assetDepreciationAccountId: ref('account.account', '1_2_02_99'),
    assetExpenseAccountId: ref('account.account', '5_3_01_01'),
  };
  const defaults: PaChartTemplateDefaults = {
    codeDigits: '9',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.pa'),
      bankAccountCodePrefix: literal('1.1.01.1'),
      cashAccountCodePrefix: literal('1.1.01.2'),
      transferAccountCodePrefix: literal('1.1.01.9'),
      accountDefaultPosReceivableAccountId: ref('account.account', '1_1_02_02'),
      incomeCurrencyExchangeAccountId: ref('account.account', '4_2_04_01'),
      expenseCurrencyExchangeAccountId: ref('account.account', '5_4_01_02'),
      accountSaleTaxId: ref('account.tax', 'itbms_7_sale'),
      accountPurchaseTaxId: ref('account.tax', 'itbms_7_purchase'),
      expenseAccountId: ref('account.account', '5_1_01_02'),
      incomeAccountId: ref('account.account', '4_1_01_01'),
      receivableAccountId: ref('account.account', '1_1_02_01'),
      payableAccountId: ref('account.account', '2_1_01_01'),
    },
    accounts: Object.fromEntries(PA_ASSET_ACCOUNT_XMLIDS.map((xmlid) => [xmlid, accountDefaults])),
  };
  assertPaTemplateTargets(defaults, accounts, taxes);
  return defaults;
}

function assertPaTemplateTargets(
  defaults: PaChartTemplateDefaults,
  accounts: readonly PaAccountRow[],
  taxes: readonly PaTaxRow[],
): void {
  const known: Readonly<Record<PaTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set([`base.${PA_COUNTRY_CODE.toLowerCase()}`]),
  };
  const visit = (where: string, fields: PaTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new Error(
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
