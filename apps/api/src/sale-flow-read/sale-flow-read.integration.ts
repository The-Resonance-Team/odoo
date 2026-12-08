import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { createSaleFlowReadHarness, type SaleFlowReadHarness } from './sale-flow-read.test-support';

/**
 * Sale flow read behaviour on a real disposable PostgreSQL (see harness).
 * Run explicitly with SALE_FLOW_READ_TEST_ADMIN_URL set:
 *   bun test --check ./src/sale-flow-read/sale-flow-read.integration.ts
 */
let harness: SaleFlowReadHarness;

beforeAll(async () => {
  harness = await createSaleFlowReadHarness();
}, 600_000);

afterAll(async () => {
  await harness?.cleanup();
}, 120_000);

describe('SaleFlowReadService on disposable PostgreSQL', () => {
  test('a confirmed order reads its done delivery and posted invoice', async () => {
    const flow = await harness.service.getSaleFlow({ id: harness.confirmedOrderId });
    expect(flow).not.toBeNull();
    expect(flow?.order).toMatchObject({
      id: harness.confirmedOrderId,
      name: 'SO-FLOW-1',
      state: 'sale',
      partnerId: harness.customerId,
      companyId: harness.companyId,
      deliveryStatus: 'pending',
      // computeSaleOrderInvoiceStatus: one invoiced line and one to invoice.
      invoiceStatus: 'to invoice',
      storedInvoiceStatus: 'to invoice',
      amounts: { amountUntaxed: '100', amountTax: '10', amountTotal: '110' },
    });
    expect(flow?.order.lines.map((line) => line.id)).toEqual([
      harness.confirmedOrderLineId,
      harness.confirmedOrderLineToInvoiceId,
    ]);
    expect(flow?.order.lines.map((line) => line.invoiceStatus)).toEqual(['invoiced', 'to invoice']);

    expect(flow?.deliveries).toHaveLength(1);
    expect(flow?.deliveries[0]).toMatchObject({
      id: harness.deliveryPickingId,
      name: 'WH/OUT/0001',
      // computePickingState: one done move, stored state is done too.
      state: 'done',
      storedState: 'done',
    });
    expect(flow?.deliveries[0]?.moves).toHaveLength(1);
    expect(flow?.deliveries[0]?.moves[0]).toMatchObject({
      id: harness.deliveryMoveId,
      state: 'done',
      productUomQty: '1',
      quantity: '1',
      isScrap: false,
      saleLineId: harness.confirmedOrderLineId,
    });

    // The entry move linked through the same order line is not a sale document.
    expect(flow?.invoices.map((invoice) => invoice.id)).toEqual([harness.invoiceId]);
    expect(flow?.invoices.map((invoice) => invoice.id)).not.toContain(harness.entryMoveId);
    expect(flow?.invoices[0]).toMatchObject({
      id: harness.invoiceId,
      name: 'INV/2026/0001',
      moveType: 'out_invoice',
      state: 'posted',
      paymentState: 'not_paid',
    });
    expect(flow?.invoices[0]?.amounts).toMatchObject({
      amountUntaxed: 100,
      amountTax: 10,
      amountTotal: 110,
    });
  });

  test('an order without deliveries reads empty deliveries and invoices', async () => {
    const flow = await harness.service.getSaleFlow({ id: harness.noDeliveryOrderId });
    expect(flow?.order).toMatchObject({ state: 'sale', invoiceStatus: 'no' });
    expect(flow?.deliveries).toEqual([]);
    expect(flow?.invoices).toEqual([]);
  });

  test('a cancelled order reads no invoice status and a cancelled delivery', async () => {
    const flow = await harness.service.getSaleFlow({ id: harness.cancelledOrderId });
    expect(flow?.order).toMatchObject({
      state: 'cancel',
      // Not a confirmed order, so addon-sale reports 'no'.
      invoiceStatus: 'no',
    });
    expect(flow?.deliveries).toHaveLength(1);
    expect(flow?.deliveries[0]).toMatchObject({
      id: harness.cancelledPickingId,
      state: 'cancel',
      storedState: 'cancel',
    });
    expect(flow?.deliveries[0]?.moves[0]?.state).toBe('cancel');
  });

  test('a missing id reads as null', async () => {
    expect(await harness.service.getSaleFlow({ id: 999_999_999n })).toBeNull();
  });

  test('malformed input fails before touching the database', async () => {
    await expect(harness.service.getSaleFlow({ id: 1 as never })).rejects.toMatchObject({
      code: 'invalid_request',
    });
  });
});
