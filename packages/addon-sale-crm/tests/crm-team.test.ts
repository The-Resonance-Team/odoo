// Odoo 20 source: odoo-old/addons/sale_crm/models/crm_team.py:9-18.
import { describe, expect, test } from 'bun:test';

import {
  computeSaleTeamDashboardButtonName,
  SALE_TEAM_SALES_ANALYSIS_ACTION,
  selectSaleTeamPrimaryChannelAction,
} from '../index';

describe('computeSaleTeamDashboardButtonName (crm_team.py:9-13)', () => {
  test('in the Sales app an opportunity team shows the sales analysis', () => {
    expect(
      computeSaleTeamDashboardButtonName({
        useOpportunities: true,
        baseName: 'Pipeline',
        inSalesApp: true,
      }),
    ).toBe('Sales Analysis');
  });

  test('outside the Sales app the crm name is kept', () => {
    expect(
      computeSaleTeamDashboardButtonName({
        useOpportunities: true,
        baseName: 'Pipeline',
        inSalesApp: false,
      }),
    ).toBe('Pipeline');
  });

  test('a team without opportunities keeps the base name', () => {
    expect(
      computeSaleTeamDashboardButtonName({
        useOpportunities: false,
        baseName: 'Leads',
        inSalesApp: true,
      }),
    ).toBe('Leads');
  });
});

describe('selectSaleTeamPrimaryChannelAction (crm_team.py:15-18)', () => {
  test('the sale analysis opens in the Sales app for opportunity teams', () => {
    expect(selectSaleTeamPrimaryChannelAction({ inSalesApp: true, useOpportunities: true })).toBe(
      SALE_TEAM_SALES_ANALYSIS_ACTION,
    );
  });

  test('otherwise the crm action stays', () => {
    expect(
      selectSaleTeamPrimaryChannelAction({ inSalesApp: false, useOpportunities: true }),
    ).toBeNull();
    expect(
      selectSaleTeamPrimaryChannelAction({ inSalesApp: true, useOpportunities: false }),
    ).toBeNull();
  });
});
