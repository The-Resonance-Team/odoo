// Odoo 20 source: l10n_in_sale/models/sale_order.py:16-45
// (_get_partner_fiscal and _get_fiscal_state), read with
// l10n_in/tests/common.py (partner setup) and l10n_in_sale/tests.
import { describe, expect, test } from 'bun:test';

import { fiscalStateForSaleOrder, partnerFiscalPositionId } from '../index';

import { FOREIGN, GJ, HP, MH, OC, saleContext, saleOrder, salePartner } from './fixtures';

describe('partnerFiscalPositionId (_get_partner_fiscal, sale_order.py:16-22)', () => {
  test('the shipping partner wins over the invoice and order partners', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { accountPositionId: 101 }),
      partnerInvoice: salePartner(2, { accountPositionId: 102 }),
      partnerShipping: salePartner(3, { accountPositionId: 103 }),
    });
    expect(partnerFiscalPositionId(order)).toBe(103);
  });

  test('the invoice partner wins when the shipping partner has none', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { accountPositionId: 101 }),
      partnerInvoice: salePartner(2, { accountPositionId: 102 }),
      partnerShipping: salePartner(3),
    });
    expect(partnerFiscalPositionId(order)).toBe(102);
  });

  test('the order partner is last, and null when no partner has a position', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { accountPositionId: 101 }),
      partnerInvoice: salePartner(2),
      partnerShipping: salePartner(3),
    });
    expect(partnerFiscalPositionId(order)).toBe(101);
    expect(
      partnerFiscalPositionId(
        saleOrder(2, { partner: salePartner(1), partnerInvoice: null, partnerShipping: null }),
      ),
    ).toBeNull();
  });
});

describe('fiscalStateForSaleOrder (_get_fiscal_state, sale_order.py:24-45)', () => {
  const context = saleContext();

  test('a special_economic_zone treatment returns the SEZ state first', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, {
        state: MH,
        countryCode: 'US',
        gstTreatment: 'special_economic_zone',
      }),
    });
    expect(fiscalStateForSaleOrder(order, context)).toEqual(OC);
  });

  test('an Indian partner state is the place of supply', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { state: MH, commercialPartnerState: MH }),
    });
    expect(fiscalStateForSaleOrder(order, context)).toEqual(MH);
  });

  test('a foreign partner country returns the foreign state, even without a state', () => {
    const withState = saleOrder(1, {
      partner: salePartner(1, {
        countryCode: 'US',
        state: { id: 900, countryId: 9, countryCode: 'US' },
      }),
    });
    const withoutState = saleOrder(2, { partner: salePartner(1, { countryCode: 'US' }) });
    expect(fiscalStateForSaleOrder(withState, context)).toEqual(FOREIGN);
    expect(fiscalStateForSaleOrder(withoutState, context)).toEqual(FOREIGN);
  });

  test('the shipping partner is used when it shares the commercial entity', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { commercialPartnerId: 7, state: GJ }),
      partnerShipping: salePartner(2, { commercialPartnerId: 7, state: HP }),
    });
    expect(fiscalStateForSaleOrder(order, context)).toEqual(HP);
  });

  test('a shipping partner of another commercial entity is ignored', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { commercialPartnerId: 7, state: GJ }),
      partnerShipping: salePartner(2, { commercialPartnerId: 8, state: HP }),
    });
    expect(fiscalStateForSaleOrder(order, context)).toEqual(GJ);
  });

  test('the partner state falls back to the commercial partner state, then the company state', () => {
    const commercial = saleOrder(1, {
      partner: salePartner(1, { state: null, commercialPartnerState: MH }),
    });
    const company = saleOrder(2, {
      partner: salePartner(1, { state: null, commercialPartnerState: null }),
      companyState: HP,
    });
    expect(fiscalStateForSaleOrder(commercial, context)).toEqual(MH);
    expect(fiscalStateForSaleOrder(company, context)).toEqual(HP);
  });

  test('a state whose country is not India returns the foreign state', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { state: { id: 900, countryId: 9, countryCode: 'US' } }),
    });
    expect(fiscalStateForSaleOrder(order, context)).toEqual(FOREIGN);
  });

  test('no state anywhere and an Indian order country keeps Odoo null', () => {
    const order = saleOrder(1, { partner: salePartner(1), companyState: null });
    expect(fiscalStateForSaleOrder(order, context)).toBeNull();
  });

  test('the TIN 96 state is returned as-is; the fiscal-position match excludes it later', () => {
    const order = saleOrder(1, { partner: salePartner(1, { state: OC }) });
    expect(fiscalStateForSaleOrder(order, context)).toEqual(OC);
  });

  test('the invoice partner is the partner to consider, before the order partner', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { state: GJ }),
      partnerInvoice: salePartner(2, { state: MH }),
      partnerShipping: salePartner(1, { state: GJ }),
    });
    expect(fiscalStateForSaleOrder(order, context)).toEqual(MH);
  });
});
