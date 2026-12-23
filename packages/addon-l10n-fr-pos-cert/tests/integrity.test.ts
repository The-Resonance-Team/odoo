import { expect, test } from 'bun:test';
import {
  INTEGRITY_ORDER,
  PosCertError,
  computeOrderHash,
  integrityOrderDomain,
  integrityReportValues,
  verifyHashChain,
  type ChainOrder,
} from '../index';

interface Entry {
  readonly id: number;
  readonly name: string;
  readonly stringToHash: string;
  readonly dateOrder: string;
  readonly displayDateOrder: string;
}

function chained(entries: readonly Entry[]): ChainOrder[] {
  const orders: ChainOrder[] = [];
  let previous = '';
  for (const entry of entries) {
    const hash = computeOrderHash(previous, entry.stringToHash);
    orders.push({ ...entry, hash });
    previous = hash;
  }
  return orders;
}

const entries: readonly Entry[] = [
  {
    id: 1,
    name: 'Order 1',
    stringToHash: '{"n":"1"}',
    dateOrder: '2024-01-03 10:00:00',
    displayDateOrder: '03/01/2024 10:00:00',
  },
  {
    id: 2,
    name: 'Order 2',
    stringToHash: '{"n":"2"}',
    dateOrder: '2024-01-01 10:00:00',
    displayDateOrder: '01/01/2024 10:00:00',
  },
  {
    id: 3,
    name: 'Order 3',
    stringToHash: '{"n":"3"}',
    dateOrder: '2024-01-02 10:00:00',
    displayDateOrder: '02/01/2024 10:00:00',
  },
];

test('the search domain and order match the report action', () => {
  expect(integrityOrderDomain(4)).toEqual([
    ['state', 'in', ['paid', 'done']],
    ['company_id', '=', 4],
    ['l10n_fr_secure_sequence_number', '!=', 0],
  ]);
  expect(INTEGRITY_ORDER).toBe('l10n_fr_secure_sequence_number ASC');
});

test('an untouched chain has no corrupted order', () => {
  const check = verifyHashChain({
    accountingUnalterable: true,
    companyName: 'ACME',
    orders: chained(entries),
  });
  expect(check.corruptedOrders).toEqual([]);
  expect(check.message).toBeNull();
});

test('first and last transactions are picked by date_order, not sequence', () => {
  const check = verifyHashChain({
    accountingUnalterable: true,
    companyName: 'ACME',
    orders: chained(entries),
  });
  expect(check.firstOrder.id).toBe(2);
  expect(check.lastOrder.id).toBe(1);
});

test('one altered order breaks the chain for every later order', () => {
  const orders = chained(entries);
  orders[1] = { ...orders[1], hash: 'broken' };
  const check = verifyHashChain({ accountingUnalterable: true, companyName: 'ACME', orders });
  expect(check.corruptedOrders).toEqual(['Order 2', 'Order 3']);
  expect(check.message).toBe('Corrupted data on point of sale order with id 3.');
});

test('the report values keep the None placeholders', () => {
  const check = verifyHashChain({
    accountingUnalterable: true,
    companyName: 'ACME',
    orders: chained(entries),
  });
  expect(integrityReportValues(check, '31/03/2024')).toEqual({
    result: {
      first_order_name: 'Order 2',
      first_order_hash: check.firstOrder.hash,
      first_order_date: '01/01/2024 10:00:00',
      last_order_name: 'Order 1',
      last_order_hash: check.lastOrder.hash,
      last_order_date: '03/01/2024 10:00:00',
    },
    msg_alert: 'None',
    printing_date: '31/03/2024',
    corrupted_orders: 'None',
  });
});

test('the report joins corrupted names and keeps the last message', () => {
  const orders = chained(entries);
  orders[1] = { ...orders[1], hash: 'broken' };
  const check = verifyHashChain({ accountingUnalterable: true, companyName: 'ACME', orders });
  const report = integrityReportValues(check, '31/03/2024');
  expect(report.msg_alert).toBe('Corrupted data on point of sale order with id 3.');
  expect(report.corrupted_orders).toBe('Order 2, Order 3');
});

test('the check requires an unalterable company', () => {
  try {
    verifyHashChain({
      accountingUnalterable: false,
      companyName: 'ACME',
      orders: chained(entries),
    });
    throw new Error('expected a PosCertError');
  } catch (error) {
    expect(error).toBeInstanceOf(PosCertError);
    expect((error as PosCertError).code).toBe('accounting_not_unalterable');
    expect((error as PosCertError).message).toBe(
      'Accounting is not unalterable for the company ACME. This mechanism is designed for companies where accounting is unalterable.',
    );
  }
});

test('the check requires at least one flagged order', () => {
  try {
    verifyHashChain({ accountingUnalterable: true, companyName: 'ACME', orders: [] });
    throw new Error('expected a PosCertError');
  } catch (error) {
    expect(error).toBeInstanceOf(PosCertError);
    expect((error as PosCertError).code).toBe('no_hash_integrity_orders');
    expect((error as PosCertError).message).toBe(
      "There isn't any order flagged for data inalterability yet for the company ACME. This mechanism only runs for point of sale orders generated after the installation of the module France - Certification CGI 286 I-3 bis. - POS",
    );
  }
});
