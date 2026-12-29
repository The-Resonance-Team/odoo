import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import type { SubcontractSeller } from '../index';
import { computeSubcontractBomPrice, computeSubcontractSellerPriceAddition } from '../index';

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

describe('computeSubcontractBomPrice (product_product.py:8-16)', () => {
  test('non-subcontract BoM leaves the base price untouched', () => {
    const seller: SubcontractSeller = { price: 150, uom: unit };
    expect(
      computeSubcontractBomPrice({ basePrice: 700, bomType: 'normal', seller, selfUom: unit }),
    ).toBe(700);
  });

  test('subcontract BoM with no seller leaves the base price untouched', () => {
    expect(
      computeSubcontractBomPrice({
        basePrice: 700,
        bomType: 'subcontract',
        seller: null,
        selfUom: unit,
      }),
    ).toBe(700);
  });

  test('subcontract BoM adds the seller price converted to the product UoM', () => {
    const seller: SubcontractSeller = { price: 150, uom: unit };
    expect(
      computeSubcontractBomPrice({ basePrice: 550, bomType: 'subcontract', seller, selfUom: unit }),
    ).toBe(700);
  });

  test('seller UoM conversion applies (dozen seller price)', () => {
    const seller: SubcontractSeller = { price: 120, uom: dozen };
    // 120 per dozen -> 10 per unit.
    expect(
      computeSubcontractBomPrice({
        basePrice: 468.75,
        bomType: 'subcontract',
        seller,
        selfUom: unit,
      }),
    ).toBeCloseTo(478.75, 10);
  });

  test('null bom type leaves the base price untouched', () => {
    const seller: SubcontractSeller = { price: 150, uom: unit };
    expect(
      computeSubcontractBomPrice({ basePrice: 300, bomType: null, seller, selfUom: unit }),
    ).toBe(300);
  });
});

describe('computeSubcontractSellerPriceAddition (product_product.py:8-16)', () => {
  test('returns 0 for a non-subcontract BoM', () => {
    const seller: SubcontractSeller = { price: 150, uom: unit };
    expect(
      computeSubcontractSellerPriceAddition({ bomType: 'normal', seller, selfUom: unit }),
    ).toBe(0);
  });

  test('returns the converted seller price for a subcontract BoM', () => {
    const seller: SubcontractSeller = { price: 150, uom: unit };
    expect(
      computeSubcontractSellerPriceAddition({ bomType: 'subcontract', seller, selfUom: unit }),
    ).toBe(150);
  });

  test('returns 0 when seller is missing', () => {
    expect(
      computeSubcontractSellerPriceAddition({
        bomType: 'subcontract',
        seller: null,
        selfUom: unit,
      }),
    ).toBe(0);
  });
});
