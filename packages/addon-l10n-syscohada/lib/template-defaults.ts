import { SYSCOHADA_ACCOUNTS, SYSCEBNL_ACCOUNTS, type AccountDefinition } from './bundle';
import { SyscohadaDataError } from './errors';

/**
 * Chart-template defaults of l10n_syscohada as pure data.
 *
 * The loader remains the only writer; this module only exposes the mapping a
 * caller applies to the Company/CompanyAccount sidecars. Keys are the Prisma
 * field names of those rows (the Odoo source name is the snake_case form of the
 * same words). Odoo keys _get_*_res_company by self.env.company.id; the mapping
 * targets the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type TemplateRefModel = 'account.account';

/** One value of a chart-template default. */
export type TemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'ref'; readonly model: TemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type TemplateFieldValues = Readonly<Record<string, TemplateDefaultValue>>;

/** The template header plus the company defaults of one chart template. */
export interface ChartTemplateDefaults {
  /** Odoo template data 'name', used verbatim (the source does not translate it). */
  readonly name: string;
  /** Odoo template data 'code_digits': account codes are padded to this width. */
  readonly codeDigits: string;
  /** Odoo template data 'res.company' for the loaded company. */
  readonly company: TemplateFieldValues;
}

/** Odoo template code of the OHADA company chart. */
export const SYSCOHADA_TEMPLATE_CODE = 'syscohada';

/** Odoo template code of the OHADA non-profit chart. */
export const SYSCEBNL_TEMPLATE_CODE = 'syscebnl';

const literal = (value: string): TemplateDefaultValue => ({ kind: 'literal', value });

const account = (xmlid: string): TemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});

/**
 * Template data and company defaults of _get_syscohada_template_data and
 * _get_syscohada_res_company (l10n_syscohada/models/template_syscohada.py:8-32).
 * Every account target is checked against the chart bundle; a missing one
 * throws a typed unknown_template_default_target instead of returning a
 * dangling default.
 */
export function syscohadaTemplateDefaults(
  accounts: readonly AccountDefinition[] = SYSCOHADA_ACCOUNTS,
): ChartTemplateDefaults {
  const defaults: ChartTemplateDefaults = {
    name: 'SYSCOHADA - Revised',
    codeDigits: '6',
    company: {
      bankAccountCodePrefix: literal('521'),
      cashAccountCodePrefix: literal('571'),
      transferAccountCodePrefix: literal('585'),
      accountDefaultPosReceivableAccountId: account('pcg_4113'),
      incomeCurrencyExchangeAccountId: account('pcg_776'),
      expenseCurrencyExchangeAccountId: account('pcg_676'),
      accountJournalEarlyPayDiscountLossAccountId: account('pcg_6019'),
      accountJournalEarlyPayDiscountGainAccountId: account('pcg_7019'),
      expenseAccountId: account('pcg_6011'),
      incomeAccountId: account('pcg_7011'),
      receivableAccountId: account('pcg_4111'),
      payableAccountId: account('pcg_4011'),
    },
  };
  assertAccountTargets(SYSCOHADA_TEMPLATE_CODE, defaults.company, accounts);
  return defaults;
}

/**
 * Template data and company defaults of _get_syscebnl_template_data and
 * _get_syscebnl_res_company (l10n_syscohada/models/template_syscebnl.py:9-35).
 * Unlike syscohada it also sets the cash-difference income/expense accounts.
 * Every account target is checked against the chart bundle; a missing one
 * throws a typed unknown_template_default_target.
 */
export function syscebnlTemplateDefaults(
  accounts: readonly AccountDefinition[] = SYSCEBNL_ACCOUNTS,
): ChartTemplateDefaults {
  const defaults: ChartTemplateDefaults = {
    name: 'SYSCEBNL',
    codeDigits: '6',
    company: {
      bankAccountCodePrefix: literal('521'),
      cashAccountCodePrefix: literal('571'),
      transferAccountCodePrefix: literal('585'),
      accountDefaultPosReceivableAccountId: account('syscebnl_412'),
      incomeCurrencyExchangeAccountId: account('syscebnl_776'),
      expenseCurrencyExchangeAccountId: account('syscebnl_676'),
      accountJournalEarlyPayDiscountLossAccountId: account('syscebnl_601'),
      accountJournalEarlyPayDiscountGainAccountId: account('syscebnl_773'),
      defaultCashDifferenceExpenseAccountId: account('syscebnl_658'),
      defaultCashDifferenceIncomeAccountId: account('syscebnl_758'),
      expenseAccountId: account('syscebnl_601'),
      incomeAccountId: account('syscebnl_7051'),
      receivableAccountId: account('syscebnl_409'),
      payableAccountId: account('syscebnl_419'),
    },
  };
  assertAccountTargets(SYSCEBNL_TEMPLATE_CODE, defaults.company, accounts);
  return defaults;
}

function assertAccountTargets(
  template: string,
  fields: TemplateFieldValues,
  accounts: readonly AccountDefinition[],
): void {
  const known = new Set(accounts.map((row) => row.xmlid));
  for (const [field, value] of Object.entries(fields)) {
    if (value.kind !== 'ref') continue;
    if (!known.has(value.xmlid)) {
      throw new SyscohadaDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: ${template}.company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
