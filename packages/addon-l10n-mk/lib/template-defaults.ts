import {
  MK_ACCOUNTS,
  MK_TAX_GROUPS,
  type MkAccountBundleRow,
  type MkTaxGroupBundleRow,
  type MkTranslatedText,
} from './bundle';
import { MkDataError } from './errors';

/**
 * Chart-template defaults of l10n_mk template_mk.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to the loaded company. Keys are the Prisma field names of
 * the CompanyAccount row; Odoo keys _get_mk_res_company by self.env.company.id,
 * so the target company is the caller's.
 */

/** template_mk.py:11 `code_digits`: account codes are padded to 6 characters. */
export const MK_CODE_DIGITS = '6';

/** A template default's target model, referenced by its Odoo xmlid. */
export type MkTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type MkTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: MkTranslatedText }
  | { readonly kind: 'ref'; readonly model: MkTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type MkTemplateFieldValues = Readonly<Record<string, MkTemplateDefaultValue>>;

export interface MkChartTemplateDefaults {
  /** `_get_mk_template_data` `code_digits`. */
  readonly codeDigits: string;
  /** `_get_mk_res_company` for the company being loaded. */
  readonly company: MkTemplateFieldValues;
}

const ref = (model: MkTemplateRefModel, xmlid: string): MkTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_mk.py (template_mk.py:9-22) with its xmlid
 * target. The bundle arguments exist for the fail-closed check: with the
 * shipped MK bundle every target resolves, and a bundle missing one throws
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function mkChartTemplateDefaults(
  accounts: readonly MkAccountBundleRow[] = MK_ACCOUNTS,
  taxGroups: readonly MkTaxGroupBundleRow[] = MK_TAX_GROUPS,
): MkChartTemplateDefaults {
  const defaults: MkChartTemplateDefaults = {
    codeDigits: MK_CODE_DIGITS,
    company: {
      accountFiscalCountryId: ref('res.country', 'base.mk'),
      incomeAccountId: ref('account.account', 'l10n_mk_account_730'),
      expenseAccountId: ref('account.account', 'l10n_mk_account_701'),
      receivableAccountId: ref('account.account', 'l10n_mk_account_120'),
      payableAccountId: ref('account.account', 'l10n_mk_account_220'),
    },
  };
  assertMkTemplateTargets(defaults, accounts, taxGroups);
  return defaults;
}

/**
 * Odoo pads an active account code to the template's code_digits width
 * (chart_template.py:462 and :548-553). The format spec `f'{code:<0{digits}}'`
 * is left-aligned zero fill, so '120' with 6 digits is '120000', not '000120';
 * a code at least as long as the width is unchanged.
 */
export function mkAccountCode(code: string, codeDigits: string = MK_CODE_DIGITS): string {
  const width = Number.parseInt(codeDigits, 10);
  return Number.isNaN(width) ? code : code.padEnd(width, '0');
}

function assertMkTemplateTargets(
  defaults: MkChartTemplateDefaults,
  accounts: readonly MkAccountBundleRow[],
  taxGroups: readonly MkTaxGroupBundleRow[],
): void {
  // base.mk has no MK bundle row of its own; the tax groups declare the MK
  // country (their country_id is base.mk), so their codes are the evidence.
  const known: Readonly<Record<MkTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups
        .filter((row) => row.countryCode !== null)
        .map((row) => `base.${(row.countryCode as string).toLowerCase()}`),
    ),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new MkDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
