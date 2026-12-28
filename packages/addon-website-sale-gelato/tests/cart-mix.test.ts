import { describe, expect, test } from 'bun:test';

import { gelatoMixWarning, mixesGelatoProducts, verifyUpdatedQuantity } from '../index';

describe('website_sale_gelato cart mix guard (sale_order.py)', () => {
  const gelatoMug = { name: 'Mug', type: 'consu', gelatoProductUid: 'gelato-mug-1' };
  const normalChair = { name: 'Chair', type: 'consu', gelatoProductUid: false as const };
  const gelatoTshirt = { name: 'T-Shirt', type: 'product', gelatoProductUid: 'gelato-shirt-1' };
  const service = { name: 'Warranty', type: 'service', gelatoProductUid: false as const };
  const gelatoService = { name: 'Gelato Service', type: 'service', gelatoProductUid: 'svc-1' };

  test('blocks a non-Gelato deliverable added to a Gelato cart', () => {
    const result = verifyUpdatedQuantity(normalChair, [{ product: gelatoMug }]);
    expect(result).toEqual({
      allowed: false,
      quantity: 0,
      warning: gelatoMixWarning('Chair'),
    });
  });

  test('blocks a Gelato deliverable added to a non-Gelato cart', () => {
    const result = verifyUpdatedQuantity(gelatoTshirt, [{ product: normalChair }]);
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.quantity).toBe(0);
      expect(result.warning).toContain('T-Shirt');
      expect(result.warning).toContain('separate shipping');
    }
  });

  test('allows Gelato products together', () => {
    expect(mixesGelatoProducts(gelatoTshirt, [{ product: gelatoMug }])).toBe(false);
    expect(verifyUpdatedQuantity(gelatoTshirt, [{ product: gelatoMug }])).toEqual({
      allowed: true,
    });
  });

  test('allows non-Gelato products together', () => {
    expect(
      verifyUpdatedQuantity({ name: 'Desk', type: 'consu', gelatoProductUid: null }, [
        { product: normalChair },
      ]),
    ).toEqual({ allowed: true });
  });

  test('ignores service lines in the cart', () => {
    expect(mixesGelatoProducts(normalChair, [{ product: service }])).toBe(false);
    expect(mixesGelatoProducts(gelatoMug, [{ product: service }])).toBe(false);
  });

  test('ignores a service candidate', () => {
    expect(mixesGelatoProducts(service, [{ product: gelatoMug }])).toBe(false);
    expect(mixesGelatoProducts(gelatoService, [{ product: normalChair }])).toBe(false);
  });

  test('empty cart never mixes', () => {
    expect(verifyUpdatedQuantity(gelatoMug, [])).toEqual({ allowed: true });
    expect(verifyUpdatedQuantity(normalChair, [])).toEqual({ allowed: true });
  });

  test('detects mix when deliverable lines are mixed with services', () => {
    const lines = [{ product: service }, { product: gelatoMug }];
    expect(mixesGelatoProducts(normalChair, lines)).toBe(true);
  });

  test('warning message names the product', () => {
    expect(gelatoMixWarning('Custom Print')).toBe(
      'The product Custom Print cannot be added to the cart as it requires separate shipping. Please place your order for the current cart first.',
    );
  });
});
