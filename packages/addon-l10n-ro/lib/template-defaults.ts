import {
  RO_ACCOUNTS,
  RO_TAX_GROUPS,
  RO_TAXES,
  type RoAccountBundleRow,
  type RoTaxBundleRow,
  type RoTaxGroupBundleRow,
  type RoTranslatedText,
} from './bundle';
import { RoLoadError } from './errors';

/**
 * Chart-template defaults of l10n_ro template_ro.py as pure data.
 *
 * The mapping is what a caller applies to res.company (the Company/
 * CompanyAccount sidecars), account.account and account.reconcile.model rows.
 * Keys are the Prisma field names of those rows; the Odoo source name is the
 * snake_case form of the same field except where the doc comment says
 * otherwise. Odoo keys _get_ro_res_company by self.env.company.id; the mapping
 * targets the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type RoTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type RoTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: RoTranslatedText }
  | { readonly kind: 'ref'; readonly model: RoTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type RoTemplateFieldValues = Readonly<Record<string, RoTemplateDefaultValue>>;

/** One `Command.create` line of a reconcile model (template_ro.py:44-49). */
export interface RoReconcileLineDefault {
  readonly accountXmlid: string;
  readonly amountType: 'percentage';
  readonly amountString: string;
  readonly label: string;
}

export interface RoReconcileModelDefault {
  readonly name: string;
  readonly lines: readonly RoReconcileLineDefault[];
}

/**
 * The RO template defaults. `company` applies to the loaded company; `accounts`
 * is keyed by account xmlid and `reconcileModels` by the template key Odoo
 * uses in _get_ro_reconcile_model.
 */
export interface RoChartTemplateDefaults {
  /** `_get_ro_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_ro_res_company` (template_ro.py:15-37). */
  readonly company: RoTemplateFieldValues;
  /** `_get_ro_account_account` (template_ro.py:121-128), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, RoTemplateFieldValues>>;
  /** `_get_ro_reconcile_model` (template_ro.py:39-119). */
  readonly reconcileModels: Readonly<Record<string, RoReconcileModelDefault>>;
}

const literal = (value: string | boolean): RoTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: RoTemplateRefModel, xmlid: string): RoTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Account code normalization of the chart loader (chart_template.py:548-553,
 * :898-900): for an active account, `f'{code:<0{code_digits}}'` left-aligns
 * the code and pads it with zeros on the RIGHT to code_digits. The RO data has
 * no `active` column, so every account is active.
 */
export function roAccountCode(code: string, codeDigits: string = '6'): string {
  const width = Number(codeDigits);
  if (!Number.isInteger(width) || width <= 0) {
    throw new RoLoadError('invalid_code_digits', `invalid code_digits: ${codeDigits}`);
  }
  return code.padEnd(width, '0');
}

/**
 * Every default of template_ro.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped RO bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function roChartTemplateDefaults(
  accounts: readonly RoAccountBundleRow[] = RO_ACCOUNTS,
  taxes: readonly RoTaxBundleRow[] = RO_TAXES,
  taxGroups: readonly RoTaxGroupBundleRow[] = RO_TAX_GROUPS,
): RoChartTemplateDefaults {
  const defaults: RoChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.ro'),
      bankAccountCodePrefix: literal('5121'),
      cashAccountCodePrefix: literal('5311'),
      transferAccountCodePrefix: literal('581'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'ro_pcg_recv'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'pcg_7651'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'pcg_6651'),
      accountJournalSuspenseAccountId: ref('account.account', 'pcg_5125'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'pcg_6092'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'pcg_709'),
      accountSaleTaxId: ref('account.tax', 'tvac_21'),
      accountPurchaseTaxId: ref('account.tax', 'tvad_21'),
      expenseAccountId: ref('account.account', 'ro_pcg_expense'),
      incomeAccountId: ref('account.account', 'ro_pcg_sale'),
      receivableAccountId: ref('account.account', 'ro_pcg_recv'),
      payableAccountId: ref('account.account', 'pcg_4011'),
      accountStockValuationId: ref('account.account', 'pcg_301'),
    },
    accounts: {
      pcg_301: {
        accountStockExpenseId: ref('account.account', 'pcg_601'),
        accountStockVariationId: ref('account.account', 'pcg_603'),
      },
    },
    reconcileModels: {
      suppadvance_template: {
        name: 'Avans Furnizor - Imobilizări Necorporale',
        lines: [
          {
            accountXmlid: 'pcg_4094',
            amountType: 'percentage',
            amountString: '100',
            label: 'Supplier Advance - Intangible Assets',
          },
        ],
      },
      custadvance_template: {
        name: 'Customer Advances',
        lines: [
          {
            accountXmlid: 'pcg_419',
            amountType: 'percentage',
            amountString: '100',
            label: 'Customer Advances',
          },
        ],
      },
      bankcomm_template: {
        name: 'Bank Commission',
        lines: [
          {
            accountXmlid: 'pcg_627',
            amountType: 'percentage',
            amountString: '100',
            label: 'Bank Commission',
          },
        ],
      },
      interest_template: {
        name: 'Interests',
        lines: [
          {
            accountXmlid: 'pcg_766',
            amountType: 'percentage',
            amountString: '100',
            label: 'Interests',
          },
        ],
      },
      inttransfer_template: {
        name: 'Internal transfer',
        lines: [
          {
            accountXmlid: 'pcg_581',
            amountType: 'percentage',
            amountString: '100',
            label: 'Internal transfer',
          },
        ],
      },
      payroll_template: {
        name: 'Wages',
        lines: [
          {
            accountXmlid: 'pcg_421',
            amountType: 'percentage',
            amountString: '100',
            label: 'Wages',
          },
        ],
      },
      pendsettl_template: {
        name: 'Operations being clarified',
        lines: [
          {
            accountXmlid: 'pcg_473',
            amountType: 'percentage',
            amountString: '100',
            label: 'Operations being clarified',
          },
        ],
      },
    },
  };
  assertRoTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertRoTemplateTargets(
  defaults: RoChartTemplateDefaults,
  accounts: readonly RoAccountBundleRow[],
  taxes: readonly RoTaxBundleRow[],
  taxGroups: readonly RoTaxGroupBundleRow[],
): void {
  // base.ro has no RO bundle row of its own; the tax groups declare the RO
  // country (their country_id is base.ro), so their codes are the evidence.
  const known: Readonly<Record<RoTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const fail = (where: string, model: RoTemplateRefModel, xmlid: string): never => {
    throw new RoLoadError(
      'unknown_template_default_target',
      `unknown_template_default_target: ${where} -> ${model} ${xmlid}`,
    );
  };
  const visit = (where: string, fields: RoTemplateFieldValues): void => {
    for (const [name, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) fail(`${where}.${name}`, value.model, value.xmlid);
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) visit(xmlid, fields);
  for (const [key, model] of Object.entries(defaults.reconcileModels)) {
    for (const line of model.lines) {
      if (!known['account.account'].has(line.accountXmlid)) {
        fail(`reconcile.${key}.account_id`, 'account.account', line.accountXmlid);
      }
    }
  }
}
