import { describe, expect, it } from 'bun:test';

import { prepareInvoiceVals, savedOrderError } from '../index';
import type { PosInvoiceOrder, RefundedPosOrder } from '../index';

describe('savedOrderError', () => {
  const base = {
    isRequired: true,
    toInvoice: false,
    amountTotal: 100,
    simplifiedInvoiceLimit: 400,
    refundedOrder: null,
  };

  it('does nothing when TicketBAI is not required', () => {
    expect(
      savedOrderError({
        ...base,
        isRequired: false,
        amountTotal: 500,
        refundedOrder: { hasAccountMove: false },
      }),
    ).toBeNull();
  });

  it('refuses a simplified invoice over the limit', () => {
    expect(savedOrderError({ ...base, amountTotal: 400.01 })).toBe(
      'Please create an invoice for an amount over 400.0.',
    );
  });

  it('allows the exact limit, which is compared with a strict >', () => {
    expect(savedOrderError({ ...base, amountTotal: 400 })).toBeNull();
  });

  it('allows any amount when an invoice is requested', () => {
    expect(savedOrderError({ ...base, toInvoice: true, amountTotal: 1000 })).toBeNull();
  });

  it('prints a fractional limit like Python %s of a Float', () => {
    expect(savedOrderError({ ...base, amountTotal: 401, simplifiedInvoiceLimit: 400.5 })).toBe(
      'Please create an invoice for an amount over 400.5.',
    );
  });

  it('refuses to invoice a refund whose linked order is not invoiced', () => {
    const refundedOrder: RefundedPosOrder = { hasAccountMove: false };
    expect(savedOrderError({ ...base, toInvoice: true, refundedOrder })).toBe(
      "You cannot invoice a refund whose linked order hasn't been invoiced.",
    );
  });

  it('refuses a non-invoiced refund whose linked order is invoiced', () => {
    const refundedOrder: RefundedPosOrder = { hasAccountMove: true };
    expect(savedOrderError({ ...base, refundedOrder })).toBe(
      'Please invoice the refund as the linked order has been invoiced.',
    );
  });

  it('accepts a refund whose invoicing matches the linked order', () => {
    expect(
      savedOrderError({ ...base, refundedOrder: { hasAccountMove: true }, toInvoice: true }),
    ).toBeNull();
    expect(savedOrderError({ ...base, refundedOrder: { hasAccountMove: false } })).toBeNull();
  });
});

describe('prepareInvoiceVals', () => {
  const baseValues = { name: 'INV/0001', move_type: 'out_invoice' };

  function order(
    isTbaiRequired: boolean,
    l10nEsInvoiceType: PosInvoiceOrder['l10nEsInvoiceType'],
  ): PosInvoiceOrder {
    return { isTbaiRequired, l10nEsInvoiceType };
  }

  it('copies the agreed refund reason into the invoice values', () => {
    expect(
      prepareInvoiceVals({
        baseValues,
        orders: [order(true, 'R1'), order(true, 'R1')],
      }),
    ).toEqual({
      error: null,
      values: { ...baseValues, l10n_es_invoice_type: 'R1' },
    });
  });

  it('accepts a single order', () => {
    expect(prepareInvoiceVals({ baseValues, orders: [order(true, 'R3')] }).values).toEqual({
      ...baseValues,
      l10n_es_invoice_type: 'R3',
    });
  });

  it('refuses to mix orders that require TicketBAI with those that do not', () => {
    const plan = prepareInvoiceVals({
      baseValues,
      orders: [order(true, 'R1'), order(false, 'R1')],
    });
    expect(plan.error).toBe("You cannot mix orders that require TicketBAI with those that don't.");
    expect(plan.values).toEqual(baseValues);
  });

  it('refuses to consolidate different refund reasons', () => {
    const plan = prepareInvoiceVals({
      baseValues,
      orders: [order(true, 'R1'), order(true, 'R2')],
    });
    expect(plan.error).toBe(
      'You cannot consolidate orders with different TicketBAI refund reasons.',
    );
    expect(plan.values).toEqual(baseValues);
  });

  it('treats null and false reasons as the same unset value', () => {
    expect(
      prepareInvoiceVals({ baseValues, orders: [order(true, false), order(true, null)] }).values,
    ).toEqual({ ...baseValues, l10n_es_invoice_type: false });
  });

  it('leaves the values alone when TicketBAI is not required', () => {
    expect(
      prepareInvoiceVals({ baseValues, orders: [order(false, 'R1'), order(false, 'R2')] }),
    ).toEqual({ error: null, values: baseValues });
  });

  it('does not mutate the base values', () => {
    prepareInvoiceVals({ baseValues, orders: [order(true, 'R1')] });
    expect(baseValues).toEqual({ name: 'INV/0001', move_type: 'out_invoice' });
  });
});
