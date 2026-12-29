import { describe, expect, test } from 'bun:test';
import {
  isDropshipped,
  isResupplyDropship,
  useInventoryValuation,
  computeDestAddressId,
  prepareProcurementPartnerId,
} from '../index';

describe('smoke', () => {
  test('resupply dropship', () => {
    expect(
      isResupplyDropship({
        subcontractorParentPath: '1/2/',
        locationDestParentPath: '1/2/3/',
        locationSourceUsage: 'supplier',
      }),
    ).toBe(true);
  });
  test('dropshipped subcontract', () => {
    expect(
      isDropshipped({
        baseDropshipped: false,
        partnerSubcontractorParentPath: '1/2/',
        locationParentPath: '1/2/3/',
        locationDestParentPath: null,
        locationSourceUsage: 'supplier',
        locationDestUsage: 'customer',
      }),
    ).toBe(true);
  });
  test('useInventoryValuation', () => {
    expect(
      useInventoryValuation({
        superUseInventoryValuation: false,
        isStorable: true,
        dropshippedMoves: [
          { isResupplyDropship: true, isResupplyDropshipOfDropshippedProduction: false },
        ],
      }),
    ).toBe(true);
  });
  test('dest address', () => {
    expect(
      computeDestAddressId({
        defaultLocationDestIdIsSubcontractingLoc: true,
        subcontractorIds: [5n],
        superDestAddressId: null,
      }),
    ).toBe(5n);
  });
  test('procurement partner', () => {
    expect(
      prepareProcurementPartnerId({
        currentPartnerId: null,
        locationIsSubcontract: true,
        subcontractorIds: [7n],
      }),
    ).toBe(7n);
  });
});
