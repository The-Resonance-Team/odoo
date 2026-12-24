import { describe, expect, test } from 'bun:test';

import {
  buildTableMergePlan,
  emptyLocalOrdersMergedOnTable,
  groupOpenOrdersByTable,
  shouldMergeTableOrders,
} from '../index';
import type { SyncOrder } from '../index';

// Odoo sources: utils/devices_synchronisation.js and postSyncAllOrders in
// services/pos_store.js.

const order = (overrides: Partial<SyncOrder>): SyncOrder => ({
  id: 1,
  uuid: 'order-1',
  isSynced: true,
  finalized: false,
  tableId: 10,
  lineIds: [],
  ...overrides,
});

describe('groupOpenOrdersByTable', () => {
  test('keeps open orders with a table, grouped by table', () => {
    const groups = groupOpenOrdersByTable([
      order({ id: 1, uuid: 'a', tableId: 10 }),
      order({ id: 2, uuid: 'b', isSynced: false, tableId: 10 }),
      order({ id: 3, uuid: 'c', finalized: true, tableId: 10 }),
      order({ id: 4, uuid: 'd', tableId: null }),
      order({ id: 5, uuid: 'e', tableId: 11 }),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].tableId).toBe(10);
    expect(groups[0].orders.map((o) => o.uuid)).toEqual(['a', 'b']);
    expect(groups[1].orders.map((o) => o.uuid)).toEqual(['e']);
  });
});

describe('shouldMergeTableOrders', () => {
  test('a single order, synced or local, never merges', () => {
    expect(shouldMergeTableOrders([order({ uuid: 'only' })])).toBe(false);
    expect(shouldMergeTableOrders([order({ uuid: 'only', isSynced: false })])).toBe(false);
  });

  test('one local and one synced order on a table merges', () => {
    expect(
      shouldMergeTableOrders([
        order({ uuid: 'synced' }),
        order({ uuid: 'local', isSynced: false }),
      ]),
    ).toBe(true);
  });

  test('two synced or two local orders merge', () => {
    expect(shouldMergeTableOrders([order({ uuid: 'a' }), order({ uuid: 'b' })])).toBe(true);
    expect(
      shouldMergeTableOrders([
        order({ uuid: 'a', isSynced: false }),
        order({ uuid: 'b', isSynced: false }),
      ]),
    ).toBe(true);
  });

  test('two synced plus a local order merges', () => {
    expect(
      shouldMergeTableOrders([
        order({ uuid: 'a' }),
        order({ uuid: 'b' }),
        order({ uuid: 'c', isSynced: false }),
      ]),
    ).toBe(true);
  });
});

describe('buildTableMergePlan', () => {
  test('drains into the highest-id synced order, local lines first', () => {
    const plan = buildTableMergePlan(
      {
        tableId: 10,
        orders: [
          order({ id: 1, uuid: 'synced-1', lineIds: [1, 2] }),
          order({ id: 5, uuid: 'synced-5', lineIds: [5] }),
          order({ id: 2, uuid: 'local', isSynced: false, lineIds: [3] }),
        ],
      },
      'local',
    );
    expect(plan).not.toBeNull();
    expect(plan?.uniqueOrderUuid).toBe('synced-5');
    expect(plan?.lineMoves).toEqual([
      { fromUuid: 'local', lineIds: [3] },
      { fromUuid: 'synced-1', lineIds: [1, 2] },
    ]);
    expect(plan?.deleteOrderUuids).toEqual(['local', 'synced-1']);
    expect(plan?.redirectSelection).toBe(true);
  });

  test('no synced order: the source would drain into undefined', () => {
    const plan = buildTableMergePlan({
      tableId: 10,
      orders: [
        order({ id: 2, uuid: 'local-1', isSynced: false, lineIds: [3] }),
        order({ id: 3, uuid: 'local-2', isSynced: false, lineIds: [4] }),
      ],
    });
    expect(plan?.uniqueOrderUuid).toBeUndefined();
    expect(plan?.lineMoves).toHaveLength(2);
    expect(plan?.redirectSelection).toBe(false);
  });

  test('a local order is drained into the synced one', () => {
    const plan = buildTableMergePlan({
      tableId: 10,
      orders: [order({ uuid: 'synced' }), order({ uuid: 'local', isSynced: false, lineIds: [7] })],
    });
    expect(plan?.uniqueOrderUuid).toBe('synced');
    expect(plan?.lineMoves).toEqual([{ fromUuid: 'local', lineIds: [7] }]);
    expect(plan?.deleteOrderUuids).toEqual(['local']);
  });

  test('a single order has no plan', () => {
    expect(buildTableMergePlan({ tableId: 10, orders: [order({ uuid: 'only' })] })).toBeNull();
  });
});

describe('emptyLocalOrdersMergedOnTable', () => {
  test('removes the empty local orders left by the server merge', () => {
    const synced = order({ uuid: 'synced', tableId: 10, lineIds: [1] });
    const all = [
      synced,
      order({ uuid: 'empty', isSynced: false, tableId: 10, lineIds: [] }),
      order({ uuid: 'filled', isSynced: false, tableId: 10, lineIds: [2] }),
      order({ uuid: 'other-table', isSynced: false, tableId: 11, lineIds: [] }),
    ];
    const result = emptyLocalOrdersMergedOnTable([synced], all, 'empty');
    expect(result).toEqual([
      { syncedOrderUuid: 'synced', emptyOrderUuids: ['empty'], redirectCurrentOrder: true },
    ]);
    expect(emptyLocalOrdersMergedOnTable([synced], all, 'filled')[0].redirectCurrentOrder).toBe(
      false,
    );
  });

  test('a finalized or table-less synced order cleans nothing', () => {
    const all = [order({ uuid: 'empty', isSynced: false, tableId: 10, lineIds: [] })];
    expect(emptyLocalOrdersMergedOnTable([order({ uuid: 's', finalized: true })], all)).toEqual([]);
    expect(emptyLocalOrdersMergedOnTable([order({ uuid: 's', tableId: null })], all)).toEqual([]);
  });
});
