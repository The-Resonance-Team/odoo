// digest.digest extension (odoo-old/addons/sale_management/models/digest.py):
//   _compute_kpi_sale_total_value :12-20
//   _get_kpi_custom_settings     :22-29
//
// The read_group and the menu lookups stay in the caller: the digest helpers
// of addon-digest build the read-group plan and the KPI settings from plain
// values.

import { getKpiCustomSettings, planKpiReadGroup } from '@odoo/addon-digest';

import type {
  DigestKpiSettings,
  KpiMenuIds,
  KpiReadGroupInput,
  KpiReadGroupPlan,
} from '@odoo/addon-digest';

/** The additional domain of _compute_kpi_sale_total_value: confirmed orders only. */
export const SALE_TOTAL_STATE_DOMAIN = [['state', 'not in', ['draft', 'cancel', 'sent']]] as const;

export type SaleTotalKpiInput = Pick<KpiReadGroupInput, 'start' | 'end' | 'companyIds'>;

/**
 * _compute_kpi_sale_total_value: the sale report read grouped on 'date',
 * restricted to non-draft, non-cancelled, non-sent orders, summing
 * price_total. It reuses digest's _calculate_kpi plan (addon-digest).
 */
export function planSaleTotalKpi(input: SaleTotalKpiInput): KpiReadGroupPlan {
  return planKpiReadGroup({
    ...input,
    dateField: 'date',
    companyField: 'company_id',
    additionalDomain: [['state', 'not in', ['draft', 'cancel', 'sent']]],
    isCrossCompany: false,
    sumField: 'price_total',
  });
}

export interface SaleTotalKpiSettingsInput {
  readonly menuIds: KpiMenuIds;
  /** sale.sale_menu_root id. */
  readonly saleMenuRootId: bigint;
}

/**
 * _get_kpi_custom_settings: digest's settings (addon-digest's
 * getKpiCustomSettings) plus the All Sales action link and its sequence
 * 2500. Unlike Odoo the port does not mutate the base dictionaries.
 */
export function computeSaleTotalKpiSettings(input: SaleTotalKpiSettingsInput): DigestKpiSettings {
  const base = getKpiCustomSettings(input.menuIds);
  return {
    ...base,
    kpiAction: {
      ...base.kpiAction,
      kpi_all_sale_total: `sale.report_all_channels_sales_action?menu_id=${input.saleMenuRootId}`,
    },
    kpiSequence: { ...base.kpiSequence, kpi_all_sale_total: 2500 },
  };
}
