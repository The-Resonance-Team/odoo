import {
  SI_ACCOUNTS,
  SI_TAX_GROUPS,
  SI_TAXES,
  type SiAccountBundleRow,
  type SiTaxBundleRow,
  type SiTaxGroupBundleRow,
  type SiTranslatedText,
} from './bundle';

/**
 * Chart-template defaults of l10n_si template_si.py as pure data.
 *
 * Source: odoo-old/addons/l10n_si/models/template_si.py:9-33 (Odoo 20 @
 * 67611077d3ee). The loader stays the only writer; this module exposes the
 * mapping a caller applies to the CompanyAccount sidecar. Keys are the Prisma
 * field names of CompanyAccount (pkg-db sidecars.prisma); the Odoo source name
 * is their snake_case form.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type SiTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type SiTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: SiTranslatedText }
  | { readonly kind: 'ref'; readonly model: SiTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type SiTemplateFieldValues = Readonly<Record<string, SiTemplateDefaultValue>>;

/** The SI template defaults. `company` applies to the company being loaded. */
export interface SiChartTemplateDefaults {
  /** `_get_si_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_si_res_company` as CompanyAccount field values. */
  readonly company: SiTemplateFieldValues;
}

const literal = (value: string | boolean): SiTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: SiTemplateRefModel, xmlid: string): SiTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_si.py. The bundle arguments exist for the
 * fail-closed check: with the shipped SI bundle every target resolves, and a
 * bundle missing one throws instead of returning a dangling default.
 */
export function siChartTemplateDefaults(
  accounts: readonly SiAccountBundleRow[] = SI_ACCOUNTS,
  taxes: readonly SiTaxBundleRow[] = SI_TAXES,
  taxGroups: readonly SiTaxGroupBundleRow[] = SI_TAX_GROUPS,
): SiChartTemplateDefaults {
  const defaults: SiChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.si'),
      bankAccountCodePrefix: literal('110'),
      cashAccountCodePrefix: literal('100'),
      transferAccountCodePrefix: literal('109'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'gd_acc_125000'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'gd_acc_777000'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'gd_acc_484000'),
      accountSaleTaxId: ref('account.tax', 'gd_taxr_3'),
      accountPurchaseTaxId: ref('account.tax', 'gd_taxp_3'),
      expenseAccountId: ref('account.account', 'gd_acc_702000'),
      incomeAccountId: ref('account.account', 'gd_acc_762000'),
      receivableAccountId: ref('account.account', 'gd_acc_120000'),
      payableAccountId: ref('account.account', 'gd_acc_220000'),
    },
  };
  assertSiTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertSiTemplateTargets(
  defaults: SiChartTemplateDefaults,
  accounts: readonly SiAccountBundleRow[],
  taxes: readonly SiTaxBundleRow[],
  taxGroups: readonly SiTaxGroupBundleRow[],
): void {
  // The tax groups declare the SI country (their country_id is base.si), so
  // their codes are the evidence that base.si resolves.
  const known: Readonly<Record<SiTemplateRefModel, ReadonlySet<string>>> = {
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
