import type { TranslatedText } from './text';

/** The country whose chart this localization loads (base.sn). */
export const SN_FISCAL_COUNTRY = {
  xmlid: 'base.sn',
  code: 'SN',
} as const;

/** A model whose template rows are read from another module's CSV. */
export interface SnAccountModelSource {
  readonly model: 'account.account';
  readonly module: string;
}

/** Company values written by a Senegal template after the parent chart's. */
export interface SnCompanyDefaults {
  readonly accountFiscalCountryId: string;
  readonly accountSaleTaxId: string;
  readonly accountPurchaseTaxId: string;
}

/** One chart template as l10n_sn declares it. */
export interface SnChartTemplate {
  readonly templateCode: 'sn' | 'sn_syscebnl';
  readonly name: TranslatedText;
  readonly parentTemplateCode: 'syscohada' | 'syscebnl';
  readonly codeDigits: '6';
  /** The company values this template updates on top of the parent's. */
  readonly company: SnCompanyDefaults;
  readonly accountModelSources: readonly SnAccountModelSource[];
}

/**
 * The `sn` chart template: SYSCOHADA for Companies, on top of the OHADA
 * chart. From `_get_sn_template_data`, `_get_sn_res_company` and
 * `_get_sn_account_account` (l10n_sn/models/template_sn.py:8-30).
 */
export const SN_CHART_TEMPLATE: SnChartTemplate = {
  templateCode: 'sn',
  name: { en_US: 'SYSCOHADA for Companies' },
  parentTemplateCode: 'syscohada',
  codeDigits: '6',
  company: {
    accountFiscalCountryId: 'base.sn',
    accountSaleTaxId: 'tva_sale_18',
    accountPurchaseTaxId: 'tva_purchase_18',
  },
  accountModelSources: [{ model: 'account.account', module: 'l10n_syscohada' }],
};

/**
 * The `sn_syscebnl` chart template: SYSCEBNL for Associations. From
 * `_get_sn_syscebnl_template_data`, `_get_sn_syscebnl_res_company` and
 * `_get_sn_syscebnl_account_account`
 * (l10n_sn/models/template_sn_syscebnl.py:8-30).
 */
export const SN_SYSCEBNL_CHART_TEMPLATE: SnChartTemplate = {
  templateCode: 'sn_syscebnl',
  name: { en_US: 'SYSCEBNL for Associations' },
  parentTemplateCode: 'syscebnl',
  codeDigits: '6',
  company: {
    accountFiscalCountryId: 'base.sn',
    accountSaleTaxId: 'syscebnl_tva_sale_18',
    accountPurchaseTaxId: 'syscebnl_tva_purchase_18',
  },
  accountModelSources: [{ model: 'account.account', module: 'l10n_syscohada' }],
};

/**
 * Applies a template's company values over the parent chart's, mirroring
 * `company_values[self.env.company.id].update(...)` in
 * template_sn.py:19-24 and template_sn_syscebnl.py:19-24.
 *
 * The Odoo mapping is keyed by company id; that key is not part of the pure
 * mapping, so the caller owns the company and passes only its field values.
 * The parent values are l10n_syscohada's, which is not ported here: pass them
 * when that chart exists, otherwise start from an empty mapping.
 */
export function applySnCompanyDefaults(
  parent: Readonly<Record<string, string>>,
  template: SnChartTemplate = SN_CHART_TEMPLATE,
): Readonly<Record<string, string>> {
  return { ...parent, ...template.company };
}
