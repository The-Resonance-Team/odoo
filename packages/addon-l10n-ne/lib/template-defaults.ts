import type { NeChartCode, NeTranslatedText } from './types';

/**
 * Chart-template defaults of l10n_ne's template_ne.py and
 * template_ne_syscebnl.py as pure data.
 *
 * Odoo's chart-template loader merges a child template over its parents
 * (_get_chart_template_data, account/models/chart_template.py:855-895) and the
 * NE methods additionally call super() for the parent company values
 * (template_ne.py:18, template_ne_syscebnl.py:18). The parent addon
 * l10n_syscohada is not ported, so its company values are a caller input:
 * neChartTemplateDefaults applies the NE overrides on top, exactly like
 * company_values[company.id].update(...).
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type NeTemplateRefModel = 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type NeTemplateDefaultValue =
  | { readonly kind: 'text'; readonly value: NeTranslatedText }
  | { readonly kind: 'ref'; readonly model: NeTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping (Prisma-style field names). */
export type NeTemplateFieldValues = Readonly<Record<string, NeTemplateDefaultValue>>;

export interface NeChartTemplateDefaults {
  /** `_get_ne_template_data` name, translated. */
  readonly name: NeTranslatedText;
  /** Parent chart template code loaded before this one. */
  readonly parent: 'syscohada' | 'syscebnl';
  /** `code_digits`: account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** `_get_ne_res_company` overrides, merged over the parent company values. */
  readonly company: NeTemplateFieldValues;
}

const ref = (model: NeTemplateRefModel, xmlid: string): NeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * The NE template defaults for one chart code.
 *
 * Sources: template_ne.py:8-26 (ne) and template_ne_syscebnl.py:8-26
 * (ne_syscebnl). The names' French translations are l10n_ne/i18n/fr.po:68-75.
 * `parentCompany` stands for the unported parent template's res.company values;
 * NE's three keys win over it, as `update` does.
 */
export function neChartTemplateDefaults(
  code: NeChartCode,
  parentCompany: NeTemplateFieldValues = {},
): NeChartTemplateDefaults {
  if (code === 'ne') {
    return {
      name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
      parent: 'syscohada',
      codeDigits: '6',
      company: {
        ...parentCompany,
        accountFiscalCountryId: ref('res.country', 'base.ne'),
        accountSaleTaxId: ref('account.tax', 'tva_sale_19'),
        accountPurchaseTaxId: ref('account.tax', 'tva_purchase_19'),
      },
    };
  }
  return {
    name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
    parent: 'syscebnl',
    codeDigits: '6',
    company: {
      ...parentCompany,
      accountFiscalCountryId: ref('res.country', 'base.ne'),
      accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_19'),
      accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_19'),
    },
  };
}
