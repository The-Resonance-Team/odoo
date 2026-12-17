// Odoo 20 source: odoo-old/addons/sale_crm/models/crm_lead.py (pinned
// 67611077d3ee). Odoo case: addons/sale_crm/tests/test_sale_crm.py
// test_sale_crm_revenue asserts that confirming a quotation raises the lead's
// expected revenue only when the currencies match.
import { describe, expect, test } from 'bun:test';

import {
  computeLeadSaleData,
  computeMergeOrderCommands,
  computeOpportunityQuotationContext,
  computeQuotationAction,
  computeRevenueUpdate,
  CRM_QUOTATION_PARTNER_ACTION,
  isActionViewSaleQuotationState,
  isLeadQuotationState,
  isLeadSaleOrderState,
  SALE_ACTION_QUOTATIONS_NEW,
  selectSingleActionResId,
  type LeadSaleOrder,
} from '../index';

const companyCurrency = 1n;
const foreignCurrency = 2n;

function order(overrides: Partial<LeadSaleOrder> = {}): LeadSaleOrder {
  return {
    id: 1n,
    state: 'sale',
    amountTotal: 100,
    currencyId: companyCurrency,
    companyId: 1n,
    dateOrder: '2026-01-10 10:00:00',
    ...overrides,
  };
}

describe('sale order state domains (crm_lead.py:68-75)', () => {
  test('the quotation view includes draft, sent and cancelled orders', () => {
    expect(isActionViewSaleQuotationState('draft')).toBe(true);
    expect(isActionViewSaleQuotationState('sent')).toBe(true);
    expect(isActionViewSaleQuotationState('cancel')).toBe(true);
    expect(isActionViewSaleQuotationState('sale')).toBe(false);
  });

  test('the lead quotation count includes draft and sent orders', () => {
    expect(isLeadQuotationState('draft')).toBe(true);
    expect(isLeadQuotationState('sent')).toBe(true);
    expect(isLeadQuotationState('cancel')).toBe(false);
  });

  test('a sale order is anything but draft, sent or cancelled', () => {
    expect(isLeadSaleOrderState('sale')).toBe(true);
    expect(isLeadSaleOrderState('done')).toBe(true);
    expect(isLeadSaleOrderState('draft')).toBe(false);
    expect(isLeadSaleOrderState('sent')).toBe(false);
    expect(isLeadSaleOrderState('cancel')).toBe(false);
  });

  test('an empty state is included like filtered_domain', () => {
    expect(isLeadQuotationState(null)).toBe(false);
    expect(isLeadSaleOrderState(null)).toBe(true);
    expect(isLeadSaleOrderState(false)).toBe(true);
  });
});

describe('computeLeadSaleData (_compute_sale_data, crm_lead.py:15-27)', () => {
  test('confirmed orders are summed, quotations counted, drafts ignored', () => {
    expect(
      computeLeadSaleData({
        leadCompanyCurrencyId: companyCurrency,
        currentCompanyCurrencyId: companyCurrency,
        companyCurrencyRounding: 0.01,
        orders: [
          order({ id: 1n, state: 'sale', amountTotal: 100 }),
          order({ id: 2n, state: 'done', amountTotal: 50 }),
          order({ id: 3n, state: 'draft', amountTotal: 10 }),
          order({ id: 4n, state: 'sent', amountTotal: 20 }),
          order({ id: 5n, state: 'cancel', amountTotal: 5 }),
        ],
        rateRows: [],
        rootCompanyId: 1n,
      }),
    ).toEqual({ saleAmountTotal: 150, quotationCount: 2, saleOrderCount: 2 });
  });

  test('the amount is converted to the lead company currency', () => {
    expect(
      computeLeadSaleData({
        leadCompanyCurrencyId: companyCurrency,
        currentCompanyCurrencyId: 9n,
        companyCurrencyRounding: 0.01,
        orders: [order({ amountTotal: 50, currencyId: foreignCurrency })],
        rateRows: [{ currency: foreignCurrency, company: null, day: '2026-01-01', rate: 2 }],
        rootCompanyId: 1n,
      }).saleAmountTotal,
    ).toBe(25);
  });

  test('a lead without a company uses the current company currency', () => {
    expect(
      computeLeadSaleData({
        leadCompanyCurrencyId: null,
        currentCompanyCurrencyId: companyCurrency,
        companyCurrencyRounding: 0.01,
        orders: [order({ amountTotal: 50, currencyId: foreignCurrency })],
        rateRows: [{ currency: foreignCurrency, company: null, day: '2026-01-01', rate: 2 }],
        rootCompanyId: 1n,
      }).saleAmountTotal,
    ).toBe(25);
  });

  test('no orders gives zero and empty counts', () => {
    expect(
      computeLeadSaleData({
        leadCompanyCurrencyId: companyCurrency,
        currentCompanyCurrencyId: companyCurrency,
        companyCurrencyRounding: 0.01,
        orders: [],
        rateRows: [],
        rootCompanyId: 1n,
      }),
    ).toEqual({ saleAmountTotal: 0, quotationCount: 0, saleOrderCount: 0 });
  });
});

describe('computeOpportunityQuotationContext (_prepare_opportunity_quotation_context, crm_lead.py:77-96)', () => {
  test('shares partner, UTM, company, tags, team and salesman', () => {
    expect(
      computeOpportunityQuotationContext({
        id: 7n,
        partnerId: 3n,
        campaignId: 11n,
        mediumId: 12n,
        name: 'Big deal',
        sourceId: 13n,
        utmReference: { model: 'utm.campaign', id: 11n },
        companyId: 1n,
        currentCompanyId: 2n,
        tagIds: [4n, 5n],
        teamId: 6n,
        userId: 8n,
      }),
    ).toEqual({
      active_test: true,
      default_opportunity_id: 7n,
      default_partner_id: 3n,
      default_campaign_id: 11n,
      default_medium_id: 12n,
      default_origin: 'Big deal',
      default_source_id: 13n,
      default_utm_reference: 'utm.campaign,11',
      default_company_id: 1n,
      default_tag_ids: [[6, 0, [4n, 5n]]],
      default_team_id: 6n,
      default_user_id: 8n,
    });
  });

  test('falls back to the current company and omits empty team, user and UTM', () => {
    expect(
      computeOpportunityQuotationContext({
        id: 7n,
        partnerId: null,
        campaignId: null,
        mediumId: null,
        name: 'Small deal',
        sourceId: null,
        utmReference: null,
        companyId: null,
        currentCompanyId: 2n,
        tagIds: [],
        teamId: null,
        userId: null,
      }),
    ).toEqual({
      active_test: true,
      default_opportunity_id: 7n,
      default_partner_id: null,
      default_campaign_id: null,
      default_medium_id: null,
      default_origin: 'Small deal',
      default_source_id: null,
      default_utm_reference: null,
      default_company_id: 2n,
      default_tag_ids: [[6, 0, []]],
    });
  });
});

describe('quotation action (crm_lead.py:29-33)', () => {
  test('no partner opens the partner action, a partner a new quotation', () => {
    expect(computeQuotationAction(null)).toBe(CRM_QUOTATION_PARTNER_ACTION);
    expect(computeQuotationAction(3n)).toBe(SALE_ACTION_QUOTATIONS_NEW);
  });

  test('a single matching record opens its form, several stay in the list', () => {
    expect(selectSingleActionResId([5n])).toBe(5n);
    expect(selectSingleActionResId([5n, 6n])).toBeNull();
    expect(selectSingleActionResId([])).toBeNull();
  });
});

describe('computeRevenueUpdate (_update_revenues_from_so, crm_lead.py:104-111)', () => {
  test('the expected revenue is raised to the order untaxed total (test_sale_crm_revenue)', () => {
    expect(
      computeRevenueUpdate({
        expectedRevenue: 0,
        orderAmountUntaxed: 200,
        orderCurrencyId: companyCurrency,
        opportunityCompanyCurrencyId: companyCurrency,
      }),
    ).toBe(200);
  });

  test('a different currency does not update the revenue (test_sale_crm_revenue)', () => {
    expect(
      computeRevenueUpdate({
        expectedRevenue: 0,
        orderAmountUntaxed: 200,
        orderCurrencyId: foreignCurrency,
        opportunityCompanyCurrencyId: companyCurrency,
      }),
    ).toBeNull();
  });

  test('a lower order total does not lower the revenue', () => {
    expect(
      computeRevenueUpdate({
        expectedRevenue: 300,
        orderAmountUntaxed: 200,
        orderCurrencyId: companyCurrency,
        opportunityCompanyCurrencyId: companyCurrency,
      }),
    ).toBeNull();
  });

  test('a lead without a company currency never updates', () => {
    expect(
      computeRevenueUpdate({
        expectedRevenue: 0,
        orderAmountUntaxed: 200,
        orderCurrencyId: companyCurrency,
        opportunityCompanyCurrencyId: null,
      }),
    ).toBeNull();
  });
});

describe('computeMergeOrderCommands (_merge_get_fields_specific, crm_lead.py:98-102)', () => {
  test('every order of every merged lead is linked with a (4, id) command', () => {
    expect(computeMergeOrderCommands([3n, 4n])).toEqual([
      [4, 3n],
      [4, 4n],
    ]);
    expect(computeMergeOrderCommands([])).toEqual([]);
  });
});
