// Odoo 20 source: l10n_in_sale/models/sale_order.py:47-73, with the fiscal
// position data of l10n_in/models/template_in.py:61-117 and
// data/res_country_group.xml. The scenarios mirror
// l10n_in_sale/tests/test_l10n_in_sale_fiscal_position.py.
import { describe, expect, test } from 'bun:test';

import { computeSaleOrderFiscalPositions } from '../index';

import type { SaleFiscalPositionAssignment, SaleOrderFiscalInput } from '../index';

import {
  GJ,
  HP,
  MH,
  OC,
  companyInput,
  fiscalPosition,
  inFiscalPositions,
  saleContext,
  saleOrder,
  salePartner,
} from './fixtures';

function positionOf(
  assignments: readonly SaleFiscalPositionAssignment[],
  orderId: number,
): SaleFiscalPositionAssignment {
  const assignment = assignments.find((candidate) => candidate.orderId === orderId);
  if (!assignment) throw new Error(`No assignment for order ${orderId}`);
  return assignment;
}

describe('computeSaleOrderFiscalPositions (sale_order.py:47-73)', () => {
  const context = saleContext();

  test('an intra-state partner gets the intra-state position', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { state: GJ, commercialPartnerState: GJ }),
    });
    expect(computeSaleOrderFiscalPositions([order], context)).toEqual([
      { orderId: 1, fiscalPositionId: 11, source: 'auto' },
    ]);
  });

  test('an inter-state partner gets the inter-state position', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { state: MH, commercialPartnerState: MH }),
    });
    expect(positionOf(computeSaleOrderFiscalPositions([order], context), 1).fiscalPositionId).toBe(
      12,
    );
  });

  test('a foreign partner gets the export position, with or without a state', () => {
    const withState = saleOrder(1, {
      partner: salePartner(1, {
        countryCode: 'US',
        state: { id: 900, countryId: 9, countryCode: 'US' },
      }),
    });
    const withoutState = saleOrder(2, { partner: salePartner(1, { countryCode: 'US' }) });
    const assignments = computeSaleOrderFiscalPositions([withState, withoutState], context);
    expect(positionOf(assignments, 1).fiscalPositionId).toBe(14);
    expect(positionOf(assignments, 2).fiscalPositionId).toBe(14);
  });

  test('a SEZ GST treatment gets the SEZ position', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { state: GJ, gstTreatment: 'special_economic_zone' }),
    });
    expect(positionOf(computeSaleOrderFiscalPositions([order], context), 1).fiscalPositionId).toBe(
      13,
    );
  });

  test('a partner manual position wins, even over the SEZ treatment', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, {
        state: GJ,
        gstTreatment: 'special_economic_zone',
        accountPositionId: 14,
      }),
    });
    expect(computeSaleOrderFiscalPositions([order], context)).toEqual([
      { orderId: 1, fiscalPositionId: 14, source: 'manual' },
    ]);
  });

  test('the shipping partner manual position wins over invoice and order partners', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { accountPositionId: 14 }),
      partnerInvoice: salePartner(2, { accountPositionId: 12 }),
      partnerShipping: salePartner(3, { accountPositionId: 11 }),
    });
    expect(positionOf(computeSaleOrderFiscalPositions([order], context), 1).fiscalPositionId).toBe(
      11,
    );
  });

  test('changing the invoice partner changes the place of supply', () => {
    const order = saleOrder(1, {
      partner: salePartner(1, { state: GJ, commercialPartnerState: GJ }),
      partnerInvoice: salePartner(2, { state: MH, commercialPartnerState: MH }),
      partnerShipping: salePartner(1, { state: GJ, commercialPartnerState: GJ }),
    });
    expect(positionOf(computeSaleOrderFiscalPositions([order], context), 1).fiscalPositionId).toBe(
      12,
    );
  });

  test('the TIN 96 state matches the SEZ position when the treatment is not SEZ', () => {
    // l10n_in_sale keeps state_in_oc as the fiscal state; the inter-state group
    // excludes it and the SEZ position is the one that names it.
    const order = saleOrder(1, { partner: salePartner(1, { state: OC }) });
    expect(positionOf(computeSaleOrderFiscalPositions([order], context), 1).fiscalPositionId).toBe(
      13,
    );
  });

  test('the state falls back to the company state', () => {
    const order = saleOrder(1, { partner: salePartner(1), companyState: HP });
    const second = saleOrder(2, { partner: salePartner(1), companyState: GJ });
    const assignments = computeSaleOrderFiscalPositions([order, second], context);
    expect(positionOf(assignments, 1).fiscalPositionId).toBe(12);
    expect(positionOf(assignments, 2).fiscalPositionId).toBe(11);
  });

  test('no state anywhere assigns no position', () => {
    const order = saleOrder(1, { partner: salePartner(1), companyState: null });
    expect(computeSaleOrderFiscalPositions([order], context)).toEqual([
      { orderId: 1, fiscalPositionId: null, source: 'auto' },
    ]);
  });

  test('a non-Indian order is left to the standard compute', () => {
    const order = saleOrder(1, { countryCode: 'US' });
    expect(computeSaleOrderFiscalPositions([order], context)).toEqual([
      { orderId: 1, fiscalPositionId: null, source: 'standard' },
    ]);
  });

  test('each company resolves against its own state', () => {
    const multiCompany = saleContext({
      companies: new Map([
        [1, companyInput(1)],
        [2, companyInput(2)],
      ]),
      fiscalPositions: [...inFiscalPositions(1, GJ), ...inFiscalPositions(2, MH)],
    });
    // The same Maharashtra partner is inter-state for company 1 (Gujarat)
    // and intra-state for company 2 (Maharashtra).
    const first = saleOrder(1, { companyId: 1, partner: salePartner(1, { state: MH }) });
    const second = saleOrder(2, { companyId: 2, partner: salePartner(1, { state: MH }) });
    const assignments = computeSaleOrderFiscalPositions([first, second], multiCompany);
    expect(positionOf(assignments, 1).fiscalPositionId).toBe(12);
    expect(positionOf(assignments, 2).fiscalPositionId).toBe(21);
  });

  test('orders of one state group share the resolution, manual orders keep theirs', () => {
    const orders: SaleOrderFiscalInput[] = [
      saleOrder(1, { partner: salePartner(1, { state: MH }) }),
      saleOrder(2, { partner: salePartner(2, { state: MH }) }),
      saleOrder(3, { partner: salePartner(3, { accountPositionId: 14 }) }),
    ];
    const assignments = computeSaleOrderFiscalPositions(orders, context);
    expect(assignments.map((assignment) => assignment.fiscalPositionId)).toEqual([12, 12, 14]);
    expect(assignments.map((assignment) => assignment.source)).toEqual(['auto', 'auto', 'manual']);
  });

  test('a company without an input is a clear error', () => {
    const order = saleOrder(1, { companyId: 9, partner: salePartner(1, { state: MH }) });
    expect(() => computeSaleOrderFiscalPositions([order], context)).toThrow(
      'No fiscal company input for company 9',
    );
  });

  test('an inactive position is never matched', () => {
    const inactive = saleContext({
      fiscalPositions: [fiscalPosition(99, { autoApply: false })],
    });
    const order = saleOrder(1, { partner: salePartner(1, { state: MH }) });
    expect(
      positionOf(computeSaleOrderFiscalPositions([order], inactive), 1).fiscalPositionId,
    ).toBeNull();
  });
});
