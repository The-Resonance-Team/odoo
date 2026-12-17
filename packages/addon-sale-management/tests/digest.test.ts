// Odoo 20 source: odoo-old/addons/sale_management/models/digest.py:12-29.
import { describe, expect, test } from 'bun:test';

import { computeSaleTotalKpiSettings, planSaleTotalKpi } from '../index';

describe('planSaleTotalKpi (_compute_kpi_sale_total_value, digest.py:12-20)', () => {
  test('the sale report plan filters confirmed orders and sums price_total', () => {
    expect(
      planSaleTotalKpi({
        start: '2026-01-01 00:00:00',
        end: '2026-02-01 00:00:00',
        companyIds: [1n],
      }),
    ).toEqual({
      domain: [
        '&',
        '&',
        '&',
        ['date', '>=', '2026-01-01 00:00:00'],
        ['date', '<', '2026-02-01 00:00:00'],
        ['company_id', 'in', [1n]],
        ['state', 'not in', ['draft', 'cancel', 'sent']],
      ],
      groupby: ['company_id'],
      aggregates: ['price_total:sum'],
    });
  });

  test('the KPI is never cross-company: it filters and groups on the company', () => {
    const plan = planSaleTotalKpi({
      start: '2026-01-01 00:00:00',
      end: '2026-02-01 00:00:00',
      companyIds: [1n, 2n],
    });
    expect(plan.groupby).toEqual(['company_id']);
    expect(plan.domain.some((leaf) => Array.isArray(leaf) && leaf[0] === 'company_id')).toBe(true);
  });
});

describe('computeSaleTotalKpiSettings (_get_kpi_custom_settings, digest.py:22-29)', () => {
  const menuIds = { administrationMenuId: 1n, discussMenuId: 2n };

  test('the All Sales action and its sequence are added to the digest settings', () => {
    const settings = computeSaleTotalKpiSettings({ menuIds, saleMenuRootId: 9n });
    expect(settings.kpiAction.kpi_all_sale_total).toBe(
      'sale.report_all_channels_sales_action?menu_id=9',
    );
    expect(settings.kpiSequence.kpi_all_sale_total).toBe(2500);
    expect(settings.kpiAction.kpi_mail_message_total).toBe('mail.action_discuss?menu_id=2');
  });

  test('the digest base settings are not mutated', () => {
    computeSaleTotalKpiSettings({ menuIds, saleMenuRootId: 9n });
    const again = computeSaleTotalKpiSettings({ menuIds, saleMenuRootId: 10n });
    expect(again.kpiAction.kpi_all_sale_total).toBe(
      'sale.report_all_channels_sales_action?menu_id=10',
    );
    expect(again.kpiAction.kpi_mail_message_total).toBe('mail.action_discuss?menu_id=2');
  });
});
