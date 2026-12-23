import { expect, test } from 'bun:test';
import {
  PosCertError,
  assertClosingImmutable,
  closingAmounts,
  closingInterval,
  closingName,
  formatOdooDateTime,
  planClosing,
} from '../index';

const now = new Date(Date.UTC(2024, 2, 31, 12, 30, 45, 123));

test('formatOdooDateTime drops sub-second precision', () => {
  expect(formatOdooDateTime(now)).toBe('2024-03-31 12:30:45');
});

test('daily is a literal 24 hours', () => {
  expect(closingInterval('daily', now)).toEqual({
    intervalFrom: '2024-03-30 12:30:45',
    dateStop: '2024-03-31 12:30:45',
    nameInterval: 'Daily Closing',
  });
});

test('monthly is calendar arithmetic, clamped to the target month', () => {
  expect(closingInterval('monthly', now).intervalFrom).toBe('2024-02-29 12:30:45');
  expect(closingInterval('monthly', new Date(Date.UTC(2024, 4, 31, 0, 0, 0))).intervalFrom).toBe(
    '2024-04-30 00:00:00',
  );
});

test('annually is calendar arithmetic, clamped for leap days', () => {
  expect(closingInterval('annually', now).intervalFrom).toBe('2023-03-31 12:30:45');
  expect(closingInterval('annually', new Date(Date.UTC(2024, 1, 29, 6, 0, 0))).intervalFrom).toBe(
    '2023-02-28 06:00:00',
  );
});

test('the closing name joins the label and the stop date', () => {
  expect(closingName(closingInterval('daily', now))).toBe('Daily Closing - 2024-03-31');
});

test('the first closing searches from the interval start', () => {
  const plan = planClosing({ frequency: 'daily', now, companyId: 7 });
  expect(plan.dateStart).toBe('2024-03-30 12:30:45');
  expect(plan.cumulativeTotal).toBe(0);
  expect(plan.firstOrder).toBeNull();
  expect(plan.domain).toEqual([
    ['company_id', '=', 7],
    ['state', 'in', ['paid', 'done']],
    ['date_order', '>=', '2024-03-30 12:30:45'],
  ]);
  expect(plan.order).toBe('date_order desc');
});

test('a previous closing chains on its last order and cumulative total', () => {
  const plan = planClosing({
    frequency: 'daily',
    now,
    companyId: 7,
    previousClosing: {
      createDate: '2024-03-25 08:00:00',
      cumulativeTotal: 100,
      lastOrder: { id: 5, sequenceNumber: 42 },
    },
  });
  expect(plan.dateStart).toBe('2024-03-25 08:00:00');
  expect(plan.cumulativeTotal).toBe(100);
  expect(plan.domain).toContainEqual(['l10n_fr_secure_sequence_number', '>', 42]);
  expect(plan.domain.some(([field]) => field === 'date_order')).toBe(false);
});

test('sequence 0 still wins over the date filter (Odoo tests identity, not truth)', () => {
  const plan = planClosing({
    frequency: 'daily',
    now,
    companyId: 7,
    previousClosing: {
      createDate: '2024-03-25 08:00:00',
      cumulativeTotal: 0,
      lastOrder: { id: 5, sequenceNumber: 0 },
    },
  });
  expect(plan.domain).toContainEqual(['l10n_fr_secure_sequence_number', '>', 0]);
});

test('a previous closing without a last order keeps its creation date', () => {
  const plan = planClosing({
    frequency: 'daily',
    now,
    companyId: 7,
    previousClosing: { createDate: '2024-03-25 08:00:00', cumulativeTotal: 10, lastOrder: null },
  });
  expect(plan.domain).toContainEqual(['date_order', '>=', '2024-03-25 08:00:00']);
});

test('amounts sum the interval and add the previous cumulative total', () => {
  const plan = planClosing({
    frequency: 'daily',
    now,
    companyId: 7,
    previousClosing: {
      createDate: '2024-03-25 08:00:00',
      cumulativeTotal: 100,
      lastOrder: { id: 5, sequenceNumber: 42 },
    },
  });
  const amounts = closingAmounts(plan, [
    { id: 9, sequenceNumber: 43, amountTotal: 10.5 },
    { id: 8, sequenceNumber: 44, amountTotal: 4.5 },
  ]);
  expect(amounts).toEqual({
    totalInterval: 15,
    cumulativeTotal: 115,
    lastOrderId: 9,
    lastOrderHash: 43,
    dateClosingStop: '2024-03-31 12:30:45',
    dateClosingStart: '2024-03-25 08:00:00',
    name: 'Daily Closing - 2024-03-31',
  });
});

test('an empty interval keeps the previous last order to avoid gaps', () => {
  const plan = planClosing({
    frequency: 'daily',
    now,
    companyId: 7,
    previousClosing: {
      createDate: '2024-03-25 08:00:00',
      cumulativeTotal: 100,
      lastOrder: { id: 5, sequenceNumber: 42 },
    },
  });
  const amounts = closingAmounts(plan, []);
  expect(amounts.lastOrderId).toBe(5);
  expect(amounts.lastOrderHash).toBe(42);
  expect(amounts.totalInterval).toBe(0);
  expect(amounts.cumulativeTotal).toBe(100);
});

test('with no order at all the last order is an empty recordset', () => {
  const amounts = closingAmounts(planClosing({ frequency: 'daily', now, companyId: 7 }), []);
  expect(amounts.lastOrderId).toBe(false);
  expect(amounts.lastOrderHash).toBe(false);
});

test('closings are immutable', () => {
  try {
    assertClosingImmutable();
    throw new Error('expected a PosCertError');
  } catch (error) {
    expect(error).toBeInstanceOf(PosCertError);
    expect((error as PosCertError).code).toBe('closing_write_forbidden');
    expect((error as PosCertError).message).toBe(
      'Sale Closings are not meant to be written or deleted under any circumstances.',
    );
  }
});
