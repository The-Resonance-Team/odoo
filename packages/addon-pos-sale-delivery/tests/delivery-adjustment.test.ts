import { describe, expect, it } from 'bun:test';

import { adjustDeliveryLinePriceForPosUnpaid, resolveInvoiceDeliveryCarrierId } from '../index';

describe('adjustDeliveryLinePriceForPosUnpaid', () => {
  it('adjusts the single delivery line so total reconciles to amount_unpaid', () => {
    // Odoo: price_unit = amount_unpaid - (amount_untaxed - line.price_unit)
    // untaxed 100 (incl. delivery 10) but POS left 60 unpaid -> delivery becomes -30
    const result = adjustDeliveryLinePriceForPosUnpaid({
      amountUntaxed: 100,
      amountUnpaid: 60,
      hasPosOrderLines: true,
      lines: [
        { id: 1, isDelivery: false, priceUnit: 90 },
        { id: 2, isDelivery: true, priceUnit: 10 },
      ],
    });

    expect(result).toEqual({ lineId: 2, priceUnit: -30 });
  });

  it('returns the exact Odoo formula result for a positive delivery residual', () => {
    // untaxed 150 (product 100 + delivery 50), unpaid 120 -> delivery becomes 20
    const result = adjustDeliveryLinePriceForPosUnpaid({
      amountUntaxed: 150,
      amountUnpaid: 120,
      hasPosOrderLines: true,
      lines: [
        { id: 10, isDelivery: false, priceUnit: 100 },
        { id: 11, isDelivery: true, priceUnit: 50 },
      ],
    });

    expect(result).toEqual({ lineId: 11, priceUnit: 20 });
  });

  it('skips when there is no unpaid residual', () => {
    const result = adjustDeliveryLinePriceForPosUnpaid({
      amountUntaxed: 100,
      amountUnpaid: 0,
      hasPosOrderLines: true,
      lines: [
        { id: 1, isDelivery: false, priceUnit: 90 },
        { id: 2, isDelivery: true, priceUnit: 10 },
      ],
    });

    expect(result).toBeNull();
  });

  it('skips when the order is not linked to POS lines', () => {
    const result = adjustDeliveryLinePriceForPosUnpaid({
      amountUntaxed: 100,
      amountUnpaid: 60,
      hasPosOrderLines: false,
      lines: [
        { id: 1, isDelivery: false, priceUnit: 90 },
        { id: 2, isDelivery: true, priceUnit: 10 },
      ],
    });

    expect(result).toBeNull();
  });

  it('skips when more than one delivery line exists (Odoo ambiguity guard)', () => {
    const result = adjustDeliveryLinePriceForPosUnpaid({
      amountUntaxed: 120,
      amountUnpaid: 60,
      hasPosOrderLines: true,
      lines: [
        { id: 1, isDelivery: false, priceUnit: 90 },
        { id: 2, isDelivery: true, priceUnit: 10 },
        { id: 3, isDelivery: true, priceUnit: 20 },
      ],
    });

    expect(result).toBeNull();
  });

  it('skips when there is no delivery line', () => {
    const result = adjustDeliveryLinePriceForPosUnpaid({
      amountUntaxed: 90,
      amountUnpaid: 60,
      hasPosOrderLines: true,
      lines: [{ id: 1, isDelivery: false, priceUnit: 90 }],
    });

    expect(result).toBeNull();
  });

  it('skips when order has no lines at all', () => {
    const result = adjustDeliveryLinePriceForPosUnpaid({
      amountUntaxed: 0,
      amountUnpaid: 50,
      hasPosOrderLines: true,
      lines: [],
    });

    expect(result).toBeNull();
  });
});

describe('resolveInvoiceDeliveryCarrierId', () => {
  it('copies the sale order carrier id onto the invoice', () => {
    expect(resolveInvoiceDeliveryCarrierId(7)).toBe(7);
  });

  it('returns null when the sale order has no carrier', () => {
    expect(resolveInvoiceDeliveryCarrierId(null)).toBeNull();
    expect(resolveInvoiceDeliveryCarrierId(undefined)).toBeNull();
  });

  it('preserves carrier id 0 as a defined value is not expected, but nullish only maps to null', () => {
    // Odoo stores carrier ids as positive record ids; 0 is not a real carrier.
    // The bridge only null-coalesces null/undefined.
    expect(resolveInvoiceDeliveryCarrierId(0)).toBe(0);
  });
});
