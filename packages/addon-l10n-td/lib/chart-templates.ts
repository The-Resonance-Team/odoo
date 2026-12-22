import { TdDataError } from './errors';
import { TD_SYSCEBNL_TAXES } from './taxes-syscebnl';
import { TD_TAXES } from './taxes-td';
import type { TdChartTemplateDefaults, TdTax } from './types';

/**
 * `_get_td_template_data` and the TD overlay of `_get_td_res_company`
 * (l10n_td/models/template_td.py:8-26) as pure data.
 *
 * `_get_td_res_company` first takes `_get_syscohada_res_company`
 * (l10n_syscohada/models/template_syscohada.py:16-31), which this repo does
 * not port, and then updates three values on the loaded company. Only those
 * three are recorded here. Odoo keys the mapping by `self.env.company.id`;
 * the id belongs to the caller, so it is not part of the data.
 *
 * The `taxes` argument exists for the fail-closed check: with the shipped
 * bundle every reference resolves, and a bundle missing one throws
 * `unknown_template_tax` instead of returning a dangling default.
 */
export function tdChartTemplateDefaults(
  taxes: readonly TdTax[] = TD_TAXES,
): TdChartTemplateDefaults {
  return chartDefaults(
    {
      template: 'td',
      name: { en_US: 'SYSCOHADA for Companies' },
      parent: 'syscohada',
      codeDigits: '6',
      company: {
        accountFiscalCountryId: 'base.td',
        accountSaleTaxId: 'tva_sale_18',
        accountPurchaseTaxId: 'tva_purchase_18',
      },
    },
    taxes,
  );
}

/**
 * `_get_td_syscebnl_template_data` and the TD overlay of
 * `_get_td_syscebnl_res_company`
 * (l10n_td/models/template_td_syscebnl.py:8-26) as pure data.
 *
 * The inherited `_get_syscebnl_res_company` values
 * (l10n_syscohada/models/template_syscebnl.py:15-31) are not ported, for the
 * same reason as the company chart.
 */
export function tdSyscebnlChartTemplateDefaults(
  taxes: readonly TdTax[] = TD_SYSCEBNL_TAXES,
): TdChartTemplateDefaults {
  return chartDefaults(
    {
      template: 'td_syscebnl',
      name: { en_US: 'SYSCEBNL for Associations' },
      parent: 'syscebnl',
      codeDigits: '6',
      company: {
        accountFiscalCountryId: 'base.td',
        accountSaleTaxId: 'syscebnl_tva_sale_18',
        accountPurchaseTaxId: 'syscebnl_tva_purchase_18',
      },
    },
    taxes,
  );
}

function chartDefaults(
  defaults: TdChartTemplateDefaults,
  taxes: readonly TdTax[],
): TdChartTemplateDefaults {
  const known = new Set(taxes.map((tax) => tax.xmlid));
  for (const field of ['accountSaleTaxId', 'accountPurchaseTaxId'] as const) {
    const xmlid = defaults.company[field];
    if (!known.has(xmlid)) {
      throw new TdDataError(
        'unknown_template_tax',
        `unknown_template_tax: company.${field} -> account.tax ${xmlid}`,
      );
    }
  }
  return defaults;
}
