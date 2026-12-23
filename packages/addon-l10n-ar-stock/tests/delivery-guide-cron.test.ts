import { describe, expect, test } from 'bun:test';

import {
  DELIVERY_GUIDE_CRON_BATCH_SIZE,
  deliveryGuideCronBatch,
  deliveryGuideCronDomain,
  excludePickings,
  groupPickingsByCronUser,
} from '@odoo/addon-l10n-ar-stock';

import { picking } from './fixtures';

describe('the queued-send cron', () => {
  test('the search domain selects pickings queued on a cron user', () => {
    expect(deliveryGuideCronDomain()).toEqual([
      ['l10n_ar_delivery_guide_cron_user_id', '!=', false],
    ]);
  });

  test('grouped keeps first-occurrence user order and recordset order inside a group', () => {
    const first = picking({ id: 1, name: 'A', cronUserId: 2 });
    const second = picking({ id: 2, name: 'B', cronUserId: 1 });
    const third = picking({ id: 3, name: 'C', cronUserId: 2 });
    const grouped = groupPickingsByCronUser([first, second, third]);
    expect([...grouped.keys()]).toEqual([2, 1]);
    expect(grouped.get(2)).toEqual([first, third]);
    expect(grouped.get(1)).toEqual([second]);
  });

  test('a picking without a cron user is not grouped', () => {
    const grouped = groupPickingsByCronUser([picking({ cronUserId: false })]);
    expect(grouped.size).toBe(0);
  });

  test('failed records are removed while the rest keep their order', () => {
    const first = picking({ id: 1, name: 'A' });
    const failed = picking({ id: 2, name: 'B' });
    const third = picking({ id: 3, name: 'C' });
    expect(excludePickings([first, failed, third], [failed])).toEqual([first, third]);
  });

  test('the batch is ordered by id and limited', () => {
    const records = [
      picking({ id: 3, name: 'C' }),
      picking({ id: 1, name: 'A' }),
      picking({ id: 2, name: 'B' }),
    ];
    expect(deliveryGuideCronBatch(records, 2).map((record) => record.name)).toEqual(['A', 'B']);
    expect(DELIVERY_GUIDE_CRON_BATCH_SIZE).toBe(50);
    expect(deliveryGuideCronBatch(records)).toHaveLength(3);
    expect(deliveryGuideCronBatch([], 2)).toEqual([]);
  });
});
