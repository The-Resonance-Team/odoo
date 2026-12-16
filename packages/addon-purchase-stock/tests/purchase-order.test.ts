// Odoo 20 source: odoo-old/addons/purchase_stock/models/purchase_order.py.
// The receipt and dashboard cases follow purchase_stock/tests/
// test_purchase_order.py and test_purchase_order_process.py where a test
// exists; the rest are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  applyDatePromisedOnchange,
  computeDashboardOtd,
  computeDatePromised,
  computeDestAddressId,
  computeEffectiveDate,
  computeIsShipped,
  computeReceiptStatus,
  shouldResetPickingType,
} from '../index';

import type { PickingFacts } from '../index';

const date = (iso: string): Date => new Date(iso);

const picking = (overrides: Partial<PickingFacts> = {}): PickingFacts => ({
  state: 'assigned',
  locationDestUsage: 'internal',
  dateDone: null,
  ...overrides,
});

describe('computeEffectiveDate (_compute_effective_date, purchase_order.py:48-52)', () => {
  test('the latest done receipt date wins', () => {
    expect(
      computeEffectiveDate([
        picking({ state: 'done', dateDone: date('2026-01-02T10:00:00Z') }),
        picking({ state: 'done', dateDone: date('2026-01-05T10:00:00Z') }),
        picking({ state: 'done', dateDone: date('2026-01-03T10:00:00Z') }),
      ]),
    ).toEqual(date('2026-01-05T10:00:00Z'));
  });

  test('a done return to the supplier is not an arrival', () => {
    expect(
      computeEffectiveDate([
        picking({
          state: 'done',
          locationDestUsage: 'supplier',
          dateDone: date('2026-01-05T10:00:00Z'),
        }),
      ]),
    ).toBeNull();
  });

  test('an open picking has no completion date', () => {
    expect(computeEffectiveDate([picking({ state: 'assigned' })])).toBeNull();
    expect(computeEffectiveDate([])).toBeNull();
  });
});

describe('computeIsShipped (_compute_is_shipped, purchase_order.py:54-60)', () => {
  test('no receipt is not shipped', () => {
    expect(computeIsShipped([])).toBe(false);
  });

  test('all receipts done or cancelled is shipped', () => {
    expect(computeIsShipped([{ state: 'done' }, { state: 'cancel' }])).toBe(true);
  });

  test('one open receipt is not shipped', () => {
    expect(computeIsShipped([{ state: 'done' }, { state: 'assigned' }])).toBe(false);
  });
});

describe('computeReceiptStatus (_compute_receipt_status, purchase_order.py:62-71)', () => {
  test('no receipt or only cancelled ones has no status', () => {
    expect(computeReceiptStatus([])).toBeNull();
    expect(computeReceiptStatus([{ state: 'cancel' }, { state: 'cancel' }])).toBeNull();
  });

  test('all done or cancelled is full', () => {
    expect(computeReceiptStatus([{ state: 'done' }, { state: 'cancel' }])).toBe('full');
  });

  test('some done is partial', () => {
    expect(computeReceiptStatus([{ state: 'done' }, { state: 'assigned' }])).toBe('partial');
  });

  test('nothing done is pending', () => {
    expect(computeReceiptStatus([{ state: 'assigned' }])).toBe('pending');
  });
});

describe('computeDestAddressId (_compute_dest_address_id, purchase_order.py:77-79)', () => {
  test('a customer delivery keeps the address', () => {
    expect(computeDestAddressId({ pickingTypeDestUsage: 'customer', destAddressId: 7n })).toBe(7n);
  });

  test('any other operation clears it', () => {
    expect(
      computeDestAddressId({ pickingTypeDestUsage: 'internal', destAddressId: 7n }),
    ).toBeNull();
  });
});

describe('shouldResetPickingType (_onchange_company_id, purchase_order.py:95-98)', () => {
  const input = {
    hasPickingType: true,
    pickingTypeCode: 'incoming',
    warehouseId: 1n,
    warehouseCompanyId: 1n,
    companyId: 1n,
  };

  test('an incoming type of the company is kept', () => {
    expect(shouldResetPickingType(input)).toBe(false);
  });

  test('a missing, non-incoming or other-company type is reset', () => {
    expect(shouldResetPickingType({ ...input, hasPickingType: false })).toBe(true);
    expect(shouldResetPickingType({ ...input, pickingTypeCode: 'outgoing' })).toBe(true);
    expect(shouldResetPickingType({ ...input, warehouseCompanyId: 2n })).toBe(true);
  });

  test('a company-less incoming type is kept', () => {
    expect(shouldResetPickingType({ ...input, warehouseId: null, warehouseCompanyId: null })).toBe(
      false,
    );
  });
});

describe('computeDatePromised (_compute_date_promised, purchase_order.py:81-88)', () => {
  test('a draft order has no promised date', () => {
    expect(
      computeDatePromised({
        state: 'draft',
        lines: [{ datePromised: date('2026-02-01T00:00:00Z') }],
      }),
    ).toBeNull();
  });

  test('a confirmed order promises the earliest line date', () => {
    // test_purchase_lead_time.py sets date_promised from the line planned date.
    expect(
      computeDatePromised({
        state: 'purchase',
        lines: [
          { datePromised: date('2026-02-03T00:00:00Z') },
          { datePromised: date('2026-02-01T00:00:00Z') },
          { datePromised: null },
        ],
      }),
    ).toEqual(date('2026-02-01T00:00:00Z'));
  });

  test('a cancelled order keeps the promised date and display lines are ignored', () => {
    expect(
      computeDatePromised({
        state: 'cancel',
        lines: [
          { displayType: 'line_note', datePromised: date('2026-01-01T00:00:00Z') },
          { datePromised: date('2026-02-01T00:00:00Z') },
        ],
      }),
    ).toEqual(date('2026-02-01T00:00:00Z'));
  });

  test('no line date is no promised date', () => {
    expect(computeDatePromised({ state: 'purchase', lines: [{ datePromised: null }] })).toBeNull();
  });
});

describe('applyDatePromisedOnchange (_onchange_date_promised, purchase_order.py:90-93)', () => {
  test('a set date is copied to the product lines', () => {
    const promised = date('2026-02-01T00:00:00Z');
    expect(
      applyDatePromisedOnchange(
        [{ datePromised: null }, { displayType: 'line_note', datePromised: null }],
        promised,
      ),
    ).toEqual([{ datePromised: promised }, { displayType: 'line_note', datePromised: null }]);
  });

  test('a cleared date changes nothing', () => {
    const lines = [{ datePromised: date('2026-02-01T00:00:00Z') }];
    expect(applyDatePromisedOnchange(lines, null)).toEqual(lines);
  });
});

describe('computeDashboardOtd (retrieve_dashboard, purchase_order.py:274-297)', () => {
  const purchase = (effectiveDate: Date | null, datePromised: Date, userId = 1n) => ({
    effectiveDate,
    datePromised,
    userId,
  });

  test('no purchase is a 100 % rate', () => {
    expect(computeDashboardOtd([], 1n)).toEqual({ global: '100 %', mine: '100 %' });
  });

  test('an arrival on or before the promise is on time', () => {
    expect(
      computeDashboardOtd(
        [
          purchase(date('2026-01-02T10:00:00Z'), date('2026-01-02T18:00:00Z')),
          purchase(date('2026-01-03T10:00:00Z'), date('2026-01-02T18:00:00Z')),
        ],
        1n,
      ),
    ).toEqual({ global: '50 %', mine: '50 %' });
  });

  test('no effective date counts as late and the personal rate counts the user only', () => {
    expect(
      computeDashboardOtd(
        [
          purchase(null, date('2026-01-02T18:00:00Z'), 1n),
          purchase(date('2026-01-01T10:00:00Z'), date('2026-01-02T18:00:00Z'), 2n),
        ],
        1n,
      ),
    ).toEqual({ global: '50 %', mine: '0 %' });
  });

  test('a user without purchase keeps 100 %', () => {
    expect(computeDashboardOtd([purchase(null, date('2026-01-02T18:00:00Z'), 2n)], 1n).mine).toBe(
      '100 %',
    );
  });
});
