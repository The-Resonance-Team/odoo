import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import {
  createMrpProductionReadHarness,
  type MrpProductionReadHarness,
} from './mrp-production-read.harness';

/**
 * MRP production read behaviour on a real disposable PostgreSQL (see
 * harness). Run explicitly with MRP_PRODUCTION_READ_TEST_ADMIN_URL set:
 *   bun test --check ./test/mrp-production-read/mrp-production-read.integration.ts
 */
let harness: MrpProductionReadHarness;

beforeAll(async () => {
  harness = await createMrpProductionReadHarness();
}, 600_000);

afterAll(async () => {
  await harness?.cleanup();
}, 120_000);

describe('MrpProductionReadService on disposable PostgreSQL', () => {
  test('a production order reads its BoM, components and workorders normalized', async () => {
    const order = await harness.service.getProductionOrder({ id: harness.productionId });
    expect(order).not.toBeNull();
    expect(order).toMatchObject({
      id: harness.productionId,
      name: 'MO/0001',
      companyId: harness.companyId,
      productId: harness.productId,
      bomId: harness.bomId,
      // Stored state is confirmed; the workorder is in progress.
      state: 'progress',
      storedState: 'confirmed',
      productQty: 6,
      storedProductQty: '6',
      isPlanned: false,
      isLocked: false,
      priority: '0',
    });
    // The finished move carries the deadline.
    expect(order?.dateDeadline).toEqual(harness.finishedDeadline);
    // BoM produce_delay is 0, so the workorder duration is the fallback.
    expect(order?.dateFinished).toEqual(new Date('2026-01-05T08:30:00.000Z'));

    expect(order?.bom).toMatchObject({
      id: harness.bomId,
      type: 'normal',
      productId: harness.productId,
      productQty: '2',
      produceDelayDays: 0,
      continuous: false,
      componentCount: 1,
      operationCount: 1,
    });
    expect(order?.bom?.lines).toEqual([
      {
        id: harness.bomLineId,
        productId: harness.componentProductId,
        productQty: '3',
        uomId: harness.uomId,
        sequence: 1,
        operationId: null,
      },
    ]);
    expect(order?.bom?.operations).toHaveLength(1);
    expect(order?.bom?.operations[0]).toMatchObject({
      id: harness.operationId,
      name: 'Assemble',
      workcenterId: harness.workcenterId,
      timeMode: 'manual',
      timeCycleManual: 15,
      timeModeBatch: 10,
      timeCycle: 15,
    });

    expect(order?.components).toHaveLength(1);
    expect(order?.components[0]).toMatchObject({
      moveId: harness.componentMoveId,
      productId: harness.componentProductId,
      uomId: harness.uomId,
      state: 'assigned',
      picked: true,
      productQty: '9',
      productUomQty: '9',
      bomLineId: harness.bomLineId,
      workorderId: harness.workorderId,
    });

    expect(order?.workorders).toHaveLength(1);
    const workorder = order?.workorders[0];
    expect(workorder).toMatchObject({
      id: harness.workorderId,
      name: 'Assemble',
      sequence: 10,
      workcenterName: 'Assembly',
      operationId: harness.operationId,
      operationName: 'Assemble',
      storedState: 'progress',
      qtyProduced: '1',
      qtyReportedFromPreviousWo: '0',
      durationExpected: '30',
      storedDuration: null,
    });
    expect(workorder?.timeEntries.map((entry) => entry.lossType)).toEqual([
      'productive',
      'productive',
      'performance',
    ]);
    // Two adjacent productive spans merge to 20 minutes, plus 5 performance.
    expect(workorder?.duration).toBe(25);
    expect(workorder?.durationUnit).toBe(25);
    // 100 * (30 - 25) / 30 truncated to an Integer field.
    expect(workorder?.durationPercent).toBe(16);
    expect(workorder?.progress).toBeCloseTo((25 * 100) / 30, 10);
    expect(workorder?.remainingTime).toBe(5);
  });

  test('a production order without workorders reads an empty workorder list', async () => {
    const order = await harness.service.getProductionOrder({
      id: harness.productionWithoutWorkordersId,
    });
    expect(order).toMatchObject({
      id: harness.productionWithoutWorkordersId,
      name: 'MO/0002',
      state: 'draft',
      storedState: 'draft',
      bomId: harness.bomId,
      productQty: 4,
      workorders: [],
      components: [],
    });
    // No workorder: the 60-minute default is added to date_start.
    expect(order?.dateFinished).toEqual(new Date('2026-01-05T09:00:00.000Z'));
    expect(order?.dateDeadline).toBeNull();
  });

  test('a missing id reads as null', async () => {
    expect(await harness.service.getProductionOrder({ id: 999_999_999n })).toBeNull();
  });

  test('malformed input fails before touching the database', async () => {
    await expect(harness.service.getProductionOrder({ id: 1 as never })).rejects.toMatchObject({
      code: 'invalid_request',
    });
  });
});
