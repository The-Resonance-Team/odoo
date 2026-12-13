import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import type { MoveLineValuationFacts } from '../index';
import {
  computeIsDropship,
  computeIsIn,
  computeIsOut,
  computeIsValued,
  hasInMoveLines,
  hasOutMoveLines,
  isDropshipped,
  isDropshippedReturned,
  isReturned,
  shouldCreateAccountMove,
  shouldExcludeRestrictedPartnerFromValuation,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_move.py.
const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };

const internal = { usage: 'internal' as const, companyId: 1n };
const supplier = { usage: 'supplier' as const, companyId: 1n };
const customer = { usage: 'customer' as const, companyId: 1n };
const transitNoCompany = { usage: 'transit' as const, companyId: null };
const transitCompany = { usage: 'transit' as const, companyId: 1n };

const inLine: MoveLineValuationFacts = {
  picked: true,
  excludedForValuation: false,
  sourceValued: false,
  destinationValued: true,
};
const outLine: MoveLineValuationFacts = {
  picked: true,
  excludedForValuation: false,
  sourceValued: true,
  destinationValued: false,
};
const internalLine: MoveLineValuationFacts = {
  picked: true,
  excludedForValuation: false,
  sourceValued: true,
  destinationValued: true,
};

describe('isDropshipped / isDropshippedReturned (stock_move.py:809-829)', () => {
  test('a supplier to customer move is a dropship', () => {
    expect(isDropshipped({ source: supplier, destination: customer })).toBe(true);
  });

  test('a company-less transit on either side counts as external', () => {
    expect(isDropshipped({ source: transitNoCompany, destination: customer })).toBe(true);
    expect(isDropshipped({ source: supplier, destination: transitNoCompany })).toBe(true);
  });

  test('a transit location with a company is internal', () => {
    expect(isDropshipped({ source: transitCompany, destination: customer })).toBe(false);
  });

  test('an internal destination is not a dropship', () => {
    expect(isDropshipped({ source: supplier, destination: internal })).toBe(false);
  });

  test('the returned dropship mirrors the locations', () => {
    expect(isDropshippedReturned({ source: customer, destination: supplier })).toBe(true);
    expect(isDropshippedReturned({ source: supplier, destination: customer })).toBe(false);
  });
});

describe('move line direction (stock_move.py:749-797)', () => {
  test('an incoming line enters from an unvalued source', () => {
    expect(hasInMoveLines([inLine])).toBe(true);
    expect(hasInMoveLines([outLine])).toBe(false);
    expect(hasInMoveLines([internalLine])).toBe(false);
  });

  test('an outgoing line leaves to an unvalued destination', () => {
    expect(hasOutMoveLines([outLine])).toBe(true);
    expect(hasOutMoveLines([inLine])).toBe(false);
  });

  test('unpicked or consigned lines are ignored', () => {
    expect(hasInMoveLines([{ ...inLine, picked: false }])).toBe(false);
    expect(hasOutMoveLines([{ ...outLine, excludedForValuation: true }])).toBe(false);
  });

  test('a move can be both incoming and outgoing, as in test_move_in_or_out', () => {
    // test_stockvaluation.py:1935-2017: one line enters from a customer while
    // another leaves to the customer.
    const lines = [inLine, outLine];
    expect(hasInMoveLines(lines)).toBe(true);
    expect(hasOutMoveLines(lines)).toBe(true);
  });
});

describe('direction computes (stock_move.py:87-114)', () => {
  test('a non-done move is neither in nor out', () => {
    expect(computeIsIn({ state: 'draft', lines: [inLine], returnedDropship: false })).toBe(false);
    expect(computeIsOut({ state: 'assigned', lines: [outLine], dropshipped: false })).toBe(false);
  });

  test('a done incoming move is in', () => {
    expect(computeIsIn({ state: 'done', lines: [inLine], returnedDropship: false })).toBe(true);
  });

  test('a returned dropship is not incoming', () => {
    expect(computeIsIn({ state: 'done', lines: [inLine], returnedDropship: true })).toBe(false);
  });

  test('a dropship is not outgoing', () => {
    expect(computeIsOut({ state: 'done', lines: [outLine], dropshipped: true })).toBe(false);
    expect(computeIsOut({ state: 'done', lines: [outLine], dropshipped: false })).toBe(true);
  });

  test('a done move is a dropship when either dropship flag holds', () => {
    expect(computeIsDropship({ state: 'done', dropshipped: true, returnedDropship: false })).toBe(
      true,
    );
    expect(computeIsDropship({ state: 'done', dropshipped: false, returnedDropship: true })).toBe(
      true,
    );
    expect(computeIsDropship({ state: 'draft', dropshipped: true, returnedDropship: true })).toBe(
      false,
    );
  });

  test('a move is valued when in or out', () => {
    expect(computeIsValued({ isIn: true, isOut: false })).toBe(true);
    expect(computeIsValued({ isIn: true, isOut: true })).toBe(true);
    expect(computeIsValued({ isIn: false, isOut: false })).toBe(false);
  });
});

describe('shouldCreateAccountMove (stock_move.py:882-890)', () => {
  const base = {
    isStorable: true,
    isValued: true,
    sourceValuationAccountId: null,
    destinationValuationAccountId: 3n,
    quantity: 1,
    uom: unit,
    digits: 2,
    valuation: 'real_time' as const,
  };

  test('a real-time valued storable move touching a valuation account creates one', () => {
    expect(shouldCreateAccountMove(base)).toBe(true);
    expect(
      shouldCreateAccountMove({
        ...base,
        sourceValuationAccountId: 4n,
        destinationValuationAccountId: null,
      }),
    ).toBe(true);
  });

  test('periodic valuation creates no account move', () => {
    expect(shouldCreateAccountMove({ ...base, valuation: 'periodic' })).toBe(false);
  });

  test('a non-storable or unvalued move creates none', () => {
    expect(shouldCreateAccountMove({ ...base, isStorable: false })).toBe(false);
    expect(shouldCreateAccountMove({ ...base, isValued: false })).toBe(false);
  });

  test('a zero quantity creates none', () => {
    expect(shouldCreateAccountMove({ ...base, quantity: 0 })).toBe(false);
  });

  test('a move without valuation accounts creates none', () => {
    expect(
      shouldCreateAccountMove({
        ...base,
        sourceValuationAccountId: null,
        destinationValuationAccountId: null,
      }),
    ).toBe(false);
  });
});

describe('shouldExcludeRestrictedPartnerFromValuation (stock_move.py:892-898)', () => {
  test('the company partner does not exclude the move', () => {
    expect(
      shouldExcludeRestrictedPartnerFromValuation({ restrictPartnerId: 7n, companyPartnerId: 7n }),
    ).toBe(false);
    expect(
      shouldExcludeRestrictedPartnerFromValuation({
        restrictPartnerId: null,
        companyPartnerId: 7n,
      }),
    ).toBe(false);
  });

  test('a third-party restriction excludes the move', () => {
    // test_stockvaluation.py:1710-1732 and 937-1063 (move6): owner-assigned
    // stock is not valued.
    expect(
      shouldExcludeRestrictedPartnerFromValuation({ restrictPartnerId: 9n, companyPartnerId: 7n }),
    ).toBe(true);
  });
});

describe('isReturned (stock_move.py:900-906)', () => {
  test('an incoming move from a customer is a return', () => {
    expect(
      isReturned({
        valuedType: 'in',
        sourceUsage: 'customer',
        destinationUsage: 'internal',
        hasReturnPicking: false,
      }),
    ).toBe(true);
  });

  test('an outgoing move to a supplier is a return', () => {
    expect(
      isReturned({
        valuedType: 'out',
        sourceUsage: 'internal',
        destinationUsage: 'supplier',
        hasReturnPicking: false,
      }),
    ).toBe(true);
  });

  test('other moves follow the picking return link', () => {
    expect(
      isReturned({
        valuedType: 'other',
        sourceUsage: 'internal',
        destinationUsage: 'internal',
        hasReturnPicking: true,
      }),
    ).toBe(true);
    expect(
      isReturned({
        valuedType: 'other',
        sourceUsage: 'internal',
        destinationUsage: 'internal',
        hasReturnPicking: false,
      }),
    ).toBe(false);
  });
});
