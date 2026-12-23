import { expect, test } from 'bun:test';
import {
  PosCertError,
  computePreviousOrders,
  previousOrderSearchDomain,
  type SecureOrderRef,
} from '../index';

const orders: readonly SecureOrderRef[] = [
  { id: 10, companyId: 1, sequenceNumber: 2 },
  { id: 11, companyId: 1, sequenceNumber: 3 },
  { id: 12, companyId: 1, sequenceNumber: 1 },
  { id: 13, companyId: 2, sequenceNumber: 2 },
  { id: 14, companyId: 1, sequenceNumber: 0 },
];

const posted: readonly SecureOrderRef[] = [
  { id: 100, companyId: 1, sequenceNumber: 1 },
  { id: 101, companyId: 1, sequenceNumber: 2 },
  { id: 102, companyId: 2, sequenceNumber: 1 },
];

test('the search domain matches _compute_previous_order', () => {
  expect(previousOrderSearchDomain(1, [1, 2])).toEqual([
    ['state', 'in', ['paid', 'done']],
    ['company_id', '=', 1],
    ['l10n_fr_secure_sequence_number', 'in', [1, 2]],
  ]);
});

test('each order links to the unique previous posted order of its company', () => {
  const result = computePreviousOrders(orders, posted);
  expect(result.get(10)).toBe(100);
  expect(result.get(11)).toBe(101);
  expect(result.get(12)).toBe(false);
  expect(result.get(13)).toBe(102);
});

test('orders without a sequence are skipped like Odoo filtered', () => {
  expect(computePreviousOrders(orders, posted).has(14)).toBe(false);
});

test('a duplicate previous sequence raises the Odoo UserError', () => {
  const duplicated = [...posted, { id: 103, companyId: 1, sequenceNumber: 2 }];
  try {
    computePreviousOrders([{ id: 11, companyId: 1, sequenceNumber: 3 }], duplicated);
    throw new Error('expected a PosCertError');
  } catch (error) {
    expect(error).toBeInstanceOf(PosCertError);
    expect((error as PosCertError).code).toBe('duplicate_previous_order');
    expect((error as PosCertError).message).toBe(
      'An error occurred when computing the inalterability. Impossible to get the unique previous posted point of sale order.',
    );
  }
});

test('a candidate of another company is never matched', () => {
  const result = computePreviousOrders([{ id: 20, companyId: 3, sequenceNumber: 2 }], posted);
  expect(result.get(20)).toBe(false);
});
