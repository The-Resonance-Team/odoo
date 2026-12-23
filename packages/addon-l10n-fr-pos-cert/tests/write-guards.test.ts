import { expect, test } from 'bun:test';
import {
  PosCertError,
  checkFiscalPositionWrite,
  checkLineWrite,
  checkOrderUnlink,
  checkOrderWrite,
  shouldSecureOrder,
} from '../index';

function capture(run: () => void): PosCertError {
  try {
    run();
  } catch (error) {
    if (error instanceof PosCertError) return error;
    throw error;
  }
  throw new Error('expected a PosCertError');
}

const base = {
  accountingUnalterable: true,
  state: 'paid',
  posVersion: '18.0.1.0',
  vals: {},
} as const;

test('a non-French company is never restricted', () => {
  expect(
    checkOrderWrite({ ...base, accountingUnalterable: false, vals: { pos_reference: 'x' } }),
  ).toEqual({
    hasBeenPosted: false,
  });
});

test('a posted order refuses hashed fields and lists the whole version list', () => {
  const error = capture(() => checkOrderWrite({ ...base, vals: { pos_reference: 'x' } }));
  expect(error.code).toBe('order_write_forbidden');
  expect(error.message).toBe(
    'According to the French law, you cannot modify a point of sale order. Forbidden fields: ' +
      'date_order, user_id, lines, payment_ids, pricelist_id, session_id, pos_reference, sale_journal, ' +
      'fiscal_position_id, pos_version.',
  );
});

test('legacy orders list partner_id in the error', () => {
  const error = capture(() =>
    checkOrderWrite({ ...base, posVersion: false, vals: { partner_id: 4 } }),
  );
  expect(error.message.endsWith('fiscal_position_id, partner_id.')).toBe(true);
});

test('other fields stay writable on a posted order', () => {
  expect(checkOrderWrite({ ...base, vals: { amount_total: 10 } })).toEqual({
    hasBeenPosted: false,
  });
});

test('a draft order accepts hashed fields', () => {
  expect(checkOrderWrite({ ...base, state: 'draft', vals: { pos_reference: 'x' } })).toEqual({
    hasBeenPosted: false,
  });
});

test('posting sets hasBeenPosted', () => {
  expect(checkOrderWrite({ ...base, state: 'draft', vals: { state: 'paid' } })).toEqual({
    hasBeenPosted: true,
  });
  expect(checkOrderWrite({ ...base, state: 'draft', vals: { state: 'done' } })).toEqual({
    hasBeenPosted: true,
  });
  expect(checkOrderWrite({ ...base, state: 'draft', vals: { state: 'draft' } })).toEqual({
    hasBeenPosted: false,
  });
});

test('an existing hash or sequence number can never be overwritten', () => {
  const hashError = capture(() =>
    checkOrderWrite({ ...base, state: 'draft', hash: 'abc', vals: { l10n_fr_hash: 'def' } }),
  );
  expect(hashError.code).toBe('inalterability_overwrite');
  expect(hashError.message).toBe(
    'You cannot overwrite the values ensuring the inalterability of the point of sale.',
  );
  const sequenceError = capture(() =>
    checkOrderWrite({
      ...base,
      state: 'draft',
      sequenceNumber: 3,
      vals: { l10n_fr_secure_sequence_number: 4 },
    }),
  );
  expect(sequenceError.code).toBe('inalterability_overwrite');
});

test('orders are secured only after a posting write, on a French company, when empty', () => {
  expect(shouldSecureOrder({ accountingUnalterable: true }, false)).toBe(false);
  expect(shouldSecureOrder({ accountingUnalterable: false }, true)).toBe(false);
  expect(shouldSecureOrder({ accountingUnalterable: true, hash: 'abc' }, true)).toBe(false);
  expect(shouldSecureOrder({ accountingUnalterable: true, sequenceNumber: 1 }, true)).toBe(false);
  expect(shouldSecureOrder({ accountingUnalterable: true }, true)).toBe(true);
});

test('line writes are locked only for hashed fields on invoiced or done orders', () => {
  const locked = { accountingUnalterable: true, orderHasAccountMove: false, orderState: 'done' };
  expect(capture(() => checkLineWrite({ qty: 2 }, [locked])).code).toBe('line_write_forbidden');
  expect(() => checkLineWrite({ qty: 2 }, [{ ...locked, orderState: 'paid' }])).not.toThrow();
  expect(() =>
    checkLineWrite({ qty: 2 }, [{ ...locked, orderHasAccountMove: true, orderState: 'paid' }]),
  ).toThrow(PosCertError);
  expect(() =>
    checkLineWrite({ qty: 2 }, [{ ...locked, accountingUnalterable: false }]),
  ).not.toThrow();
  expect(() => checkLineWrite({ price_subtotal: 2 }, [locked])).not.toThrow();
  expect(() =>
    checkLineWrite({ qty: 2 }, [
      { accountingUnalterable: true, orderHasAccountMove: false, orderState: 'paid' },
      locked,
    ]),
  ).toThrow(PosCertError);
});

test('the line error lists every line field', () => {
  const error = capture(() =>
    checkLineWrite({ discount: 1 }, [
      { accountingUnalterable: true, orderHasAccountMove: true, orderState: 'paid' },
    ]),
  );
  expect(error.message).toBe(
    'According to the French law, you cannot modify a point of sale order line. Forbidden fields: ' +
      'notice, product_id, qty, price_unit, discount, tax_ids, tax_ids_after_fiscal_position.',
  );
});

test('deleting a POS order is refused on an unalterable company', () => {
  expect(() => checkOrderUnlink(false)).not.toThrow();
  expect(capture(() => checkOrderUnlink(true)).code).toBe('order_unlink_forbidden');
});

test('a fiscal position used by a POS order cannot change its taxes', () => {
  expect(capture(() => checkFiscalPositionWrite({ tax_ids: [1] }, 1)).code).toBe(
    'fiscal_position_write_forbidden',
  );
  expect(() => checkFiscalPositionWrite({ tax_ids: [1] }, 0)).not.toThrow();
  expect(() => checkFiscalPositionWrite({ name: 'x' }, 5)).not.toThrow();
});
