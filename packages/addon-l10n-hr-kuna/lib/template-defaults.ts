import {
  KUNA_ACCOUNTS,
  KUNA_TAX_GROUPS,
  type KunaAccountBundleRow,
  type KunaTaxGroupBundleRow,
  type KunaTranslatedText,
} from './bundle';
import { KunaLoadError } from './errors';

/**
 * Chart-template defaults of l10n_hr_kuna template_hr_kuna.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to the company being loaded. Keys are the Prisma field names
 * of the company sidecars; the Odoo source name is the snake_case form of the
 * same field.
 *
 * _get_hr_kuna_res_company keys the mapping by self.env.company.id
 * (template_hr_kuna.py:16-32); the mapping targets the company being loaded,
 * so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type KunaTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type KunaTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: KunaTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: KunaTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type KunaTemplateFieldValues = Readonly<Record<string, KunaTemplateDefaultValue>>;

/** The Kuna template defaults; the addon defines no account or journal defaults. */
export interface KunaChartTemplateDefaults {
  /** _get_hr_kuna_template_data name (template_hr_kuna.py:12): the display name. */
  readonly name: string;
  /** _get_hr_kuna_template_data code_digits (template_hr_kuna.py:13): codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_hr_kuna_res_company (template_hr_kuna.py:16-32), keyed by the loaded company's id. */
  readonly company: KunaTemplateFieldValues;
}

const literal = (value: string | boolean): KunaTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: KunaTemplateRefModel, xmlid: string): KunaTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_hr_kuna.py with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped Kuna bundle
 * every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function kunaChartTemplateDefaults(
  accounts: readonly KunaAccountBundleRow[] = KUNA_ACCOUNTS,
  taxGroups: readonly KunaTaxGroupBundleRow[] = KUNA_TAX_GROUPS,
): KunaChartTemplateDefaults {
  const defaults: KunaChartTemplateDefaults = {
    name: 'RRIF-ov računski plan za poduzetnike',
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.hr'),
      bankAccountCodePrefix: literal('101'),
      cashAccountCodePrefix: literal('102'),
      transferAccountCodePrefix: literal('1009'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'kp_rrif1213'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'kp_rrif1050'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'kp_rrif4754'),
      expenseAccountId: ref('account.account', 'kp_rrif4199'),
      incomeAccountId: ref('account.account', 'kp_rrif7500'),
      receivableAccountId: ref('account.account', 'kp_rrif1200'),
      payableAccountId: ref('account.account', 'kp_rrif2200'),
    },
  };
  assertKunaTemplateTargets(defaults, accounts, taxGroups);
  return defaults;
}

function assertKunaTemplateTargets(
  defaults: KunaChartTemplateDefaults,
  accounts: readonly KunaAccountBundleRow[],
  taxGroups: readonly KunaTaxGroupBundleRow[],
): void {
  // base.hr has no Kuna bundle row of its own; the tax groups declare the HR
  // country (their country_id is base.hr), so their codes are the evidence.
  const known: Readonly<Record<KunaTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode === null ? [] : [`base.${row.countryCode.toLowerCase()}`],
      ),
    ),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new KunaLoadError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
