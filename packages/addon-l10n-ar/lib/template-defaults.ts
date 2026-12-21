/**
 * Chart-template defaults of l10n_ar as pure data
 * (models/template_ar_base.py, template_ar_ex.py, template_ar_ri.py and
 * account_chart_template.py).
 *
 * The ORM remains the only writer: this module exposes the mappings a caller
 * applies to the loaded company, accounts and journals, and fails closed when
 * a referenced xmlid is not in the chart bundle.
 */
import {
  AR_CHART_TEMPLATES,
  arChartTemplateChain,
  type ArChartTemplateBundle,
  type ArChartTemplateCode,
  type ArTranslatedText,
} from './chart-bundle';
import { L10nArError } from './errors';
import { responsibilityForChartTemplate } from './responsibility';

/** `_get_ar_*_template_data`: the values that describe a chart template. */
export interface ArChartTemplateMetadata {
  readonly name: string;
  readonly parent: ArChartTemplateCode | null;
  readonly codeDigits: string;
  readonly sequence: number;
}

/**
 * template_ar_base.py:10-16, template_ar_ex.py:10-17 and
 * template_ar_ri.py:10-17. Names are the English msgids (translations are not
 * ported). Sequences order the chart list: ar_ri 0, ar_base 1, ar_ex 2.
 */
export const AR_CHART_TEMPLATE_METADATA: Readonly<
  Record<ArChartTemplateCode, ArChartTemplateMetadata>
> = {
  ar_base: {
    name: 'Generic Chart of Accounts Argentina Single Taxpayer / Basis',
    parent: null,
    codeDigits: '12',
    sequence: 1,
  },
  ar_ex: {
    name: 'Argentine Generic Chart of Accounts for Exempt Individuals',
    parent: 'ar_base',
    codeDigits: '12',
    sequence: 2,
  },
  ar_ri: {
    name: 'Argentine Generic Chart of Accounts for Registered Accountants',
    parent: 'ar_ex',
    codeDigits: '12',
    sequence: 0,
  },
};

export type ArTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type ArTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: ArTranslatedText }
  | { readonly kind: 'ref'; readonly model: ArTemplateRefModel; readonly xmlid: string }
  | { readonly kind: 'companyPartner' };

export type ArTemplateFieldValues = Readonly<Record<string, ArTemplateDefaultValue>>;

export interface ArChartTemplateDefaults {
  readonly metadata: ArChartTemplateMetadata;
  /** `_get_ar_*_res_company`, applied to the loaded company. */
  readonly company: ArTemplateFieldValues;
  /** `_get_ar_base_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, ArTemplateFieldValues>>;
  /** `_get_ar_account_journal`, keyed by the generic journal xmlid. */
  readonly journals: Readonly<Record<string, ArTemplateFieldValues>>;
}

const literal = (value: string | boolean): ArTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: ArTranslatedText): ArTemplateDefaultValue => ({ kind: 'text', value });
const ref = (model: ArTemplateRefModel, xmlid: string): ArTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const AR_COMPANY_ACCOUNT_DEFAULTS: ArTemplateFieldValues = {
  accountFiscalCountryId: ref('res.country', 'base.ar'),
  bankAccountCodePrefix: literal('1.1.1.02.'),
  cashAccountCodePrefix: literal('1.1.1.01.'),
  transferAccountCodePrefix: literal('6.0.00.00.'),
  accountDefaultPosReceivableAccountId: ref('account.account', 'base_deudores_por_ventas_pos'),
  incomeCurrencyExchangeAccountId: ref('account.account', 'base_diferencias_de_cambio'),
  expenseCurrencyExchangeAccountId: ref('account.account', 'base_diferencias_de_cambio'),
  displayInvoiceTaxCompanyCurrency: literal(false),
};

const AR_BASE_COMPANY_DEFAULTS: ArTemplateFieldValues = {
  ...AR_COMPANY_ACCOUNT_DEFAULTS,
  accountDiscountExpenseAllocationId: ref('account.account', 'base_gastos_varios_comerciales'),
  accountDiscountIncomeAllocationId: ref('account.account', 'base_descuentos_obtenidos'),
  deferredExpenseAccountId: ref('account.account', 'base_gastos_pagados_por_adelantado'),
  deferredRevenueAccountId: ref('account.account', 'base_ingresos_diferidos'),
  expenseAccountId: ref('account.account', 'base_compra_mercaderia'),
  incomeAccountId: ref('account.account', 'base_venta_de_mercaderia'),
  receivableAccountId: ref('account.account', 'base_deudores_por_ventas'),
  payableAccountId: ref('account.account', 'base_proveedores'),
  downpaymentAccountId: ref('account.account', 'base_anticipos_de_clientes'),
  accountStockValuationId: ref('account.account', 'base_mercaderia_reventa'),
  accountProductionWipAccountId: ref('account.account', 'base_productos_en_proceso'),
  accountProductionWipOverheadAccountId: ref('account.account', 'base_gastos_varios_produccion'),
};

const AR_RI_COMPANY_DEFAULTS: ArTemplateFieldValues = {
  ...AR_COMPANY_ACCOUNT_DEFAULTS,
  accountSaleTaxId: ref('account.tax', 'ri_tax_vat_21_ventas'),
  accountPurchaseTaxId: ref('account.tax', 'ri_tax_vat_21_compras'),
};

/**
 * Every default of the three template files with its target. `metadata` is the
 * template data; `company`, `accounts` and `journals` are the data applied by
 * the chart loader.
 */
export function arChartTemplateDefaults(
  template: ArChartTemplateCode,
  templates: Readonly<Record<ArChartTemplateCode, ArChartTemplateBundle>> = AR_CHART_TEMPLATES,
): ArChartTemplateDefaults {
  const defaults: ArChartTemplateDefaults = {
    metadata: AR_CHART_TEMPLATE_METADATA[template],
    company:
      template === 'ar_base'
        ? AR_BASE_COMPANY_DEFAULTS
        : template === 'ar_ri'
          ? AR_RI_COMPANY_DEFAULTS
          : AR_COMPANY_ACCOUNT_DEFAULTS,
    accounts:
      template === 'ar_base'
        ? {
            base_mercaderia_reventa: {
              accountStockExpenseId: ref('account.account', 'base_compra_mercaderia'),
              accountStockVariationId: ref('account.account', 'base_variacion_mercaderia_reventa'),
            },
            base_instalaciones: {
              assetDepreciationAccountId: ref(
                'account.account',
                'base_amortizacion_acumulada_instalaciones',
              ),
              assetExpenseAccountId: ref('account.account', 'base_amortizacion_instalaciones'),
            },
            base_maq_y_equipos: {
              assetDepreciationAccountId: ref(
                'account.account',
                'base_amortizacion_acumulada_maq_y_equipos',
              ),
              assetExpenseAccountId: ref('account.account', 'base_amortizacion_maq_y_equipos'),
            },
            base_muebles_y_utiles: {
              assetDepreciationAccountId: ref(
                'account.account',
                'base_amortizacion_acumulada_muebles_utiles',
              ),
              assetExpenseAccountId: ref('account.account', 'base_amortizacion_muebles_utiles'),
            },
            base_rodados: {
              assetDepreciationAccountId: ref(
                'account.account',
                'base_amortizacion_acumulada_rodados',
              ),
              assetExpenseAccountId: ref('account.account', 'base_amortizacion_rodados'),
            },
            base_derechos_de_marca: {
              assetDepreciationAccountId: ref(
                'account.account',
                'base_amortizacion_acumulada_derechos_de_marca',
              ),
              assetExpenseAccountId: ref('account.account', 'base_amortizacion_derechos_de_marca'),
            },
          }
        : {},
    journals:
      template === 'ar_base'
        ? {
            sale: {
              name: text({ en_US: 'Ventas Preimpreso' }),
              code: literal('0001'),
              l10n_ar_afip_pos_number: literal('1'),
              l10n_ar_afip_pos_partner_id: { kind: 'companyPartner' },
              l10n_ar_afip_pos_system: literal('II_IM'),
              refundSequence: literal(false),
            },
          }
        : {},
  };
  assertArTemplateTargets(template, defaults, templates);
  return defaults;
}

/**
 * The parent account of a code prefix in an AR template
 * (template_ar_base.py:17-26). Returns null when the template does not inherit
 * ar_base or the prefix has no override, so the caller keeps the base value.
 */
export function accountParentXmlid(
  codePrefix: string,
  template: ArChartTemplateCode,
): string | null {
  if (!arChartTemplateChain(template).includes('ar_base')) return null;
  const overrides: Readonly<Record<string, string>> = {
    '1.1.1.02.': 'account_group_bancos',
    '1.1.1.01.': 'account_group_caja',
    '6.0.00.00.': 'account_group_cuentas_puentes',
  };
  return overrides[codePrefix] ?? null;
}

/**
 * _get_accounts_data_values (template_ar_base.py:97-106): the descriptions
 * AR adds to two generated accounts.
 */
export function accountsDataDescriptions(
  fiscalCountryCode: string | null | undefined,
): Readonly<Record<string, string>> {
  if (fiscalCountryCode !== 'AR') return {};
  return {
    default_cash_difference_expense_account_id: 'Cash count differences recognized as loss.',
    account_journal_early_pay_discount_loss_account_id:
      'Discounts granted for early payment recognized as loss.',
  };
}

/** The company-side effects of loading an AR chart (account_chart_template.py:21-42). */
export interface ArChartLoadingDefaults {
  readonly responsibilityXmlid: string | null;
  readonly countryXmlid: string;
  readonly taxCalculationRoundingMethod: 'round_globally';
  /** ar_base and ar_ex drop the default purchase tax (Monotributo/Exento). */
  readonly removesDefaultPurchaseTax: boolean;
}

export function arChartLoadingDefaults(template: ArChartTemplateCode): ArChartLoadingDefaults {
  return {
    responsibilityXmlid: responsibilityForChartTemplate(template),
    countryXmlid: 'base.ar',
    taxCalculationRoundingMethod: 'round_globally',
    removesDefaultPurchaseTax: template === 'ar_base' || template === 'ar_ex',
  };
}

function assertArTemplateTargets(
  template: ArChartTemplateCode,
  defaults: ArChartTemplateDefaults,
  templates: Readonly<Record<ArChartTemplateCode, ArChartTemplateBundle>>,
): void {
  const visible = new Set<string>();
  for (const current of arChartTemplateChain(template)) {
    const data = templates[current];
    for (const row of data.accounts) visible.add(`account.account:${row.xmlid}`);
    for (const row of data.taxes) visible.add(`account.tax:${row.xmlid}`);
    for (const row of data.taxGroups) {
      if (row.countryCode) visible.add(`res.country:base.${row.countryCode.toLowerCase()}`);
    }
  }
  const visit = (where: string, fields: ArTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!visible.has(`${value.model}:${value.xmlid}`)) {
        throw new L10nArError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts))
    visit(`account.${xmlid}`, fields);
  for (const [xmlid, fields] of Object.entries(defaults.journals))
    visit(`journal.${xmlid}`, fields);
}
