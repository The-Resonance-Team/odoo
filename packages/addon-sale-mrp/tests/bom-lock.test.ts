import { describe, expect, test } from 'bun:test';

import { planBomLock, shouldEnsureBomIsFree } from '../index';
import type { BomLockBom, BomLockSaleLine } from '../index';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/mrp_bom.py:10-43. Odoo case:
// test_sale_mrp_flow.py:2305-2372 (test_avoid_removing_kit_bom_in_use).

const bom = (overrides: Partial<BomLockBom> = {}): BomLockBom => ({
  active: true,
  type: 'phantom',
  productId: 100n,
  productTemplateVariantIds: [],
  companyId: 1n,
  ...overrides,
});

const saleLine = (overrides: Partial<BomLockSaleLine> = {}): BomLockSaleLine => ({
  id: 1n,
  productId: 100n,
  companyId: 1n,
  state: 'sale',
  invoiceStatus: 'no',
  moveStates: ['confirmed'],
  productDisplayName: 'Kit',
  ...overrides,
});

describe('shouldEnsureBomIsFree (mrp.bom.write condition)', () => {
  test('archiving runs the guard', () => {
    expect(shouldEnsureBomIsFree(['phantom'], { active: false })).toBe(true);
  });

  test('changing a kit to another type runs the guard', () => {
    expect(shouldEnsureBomIsFree(['phantom'], { type: 'normal' })).toBe(true);
  });

  test('keeping the kit type or a normal BoM does not', () => {
    expect(shouldEnsureBomIsFree(['phantom'], { type: 'phantom' })).toBe(false);
    expect(shouldEnsureBomIsFree(['phantom'], {})).toBe(false);
    expect(shouldEnsureBomIsFree(['normal'], { type: 'normal' })).toBe(false);
  });
});

describe('planBomLock (_ensure_bom_is_free)', () => {
  test('a confirmed sale line of the same company blocks the kit BoM', () => {
    const plan = planBomLock([bom()], [saleLine()]);
    expect(plan.problematicLineIds).toEqual([1n]);
    expect(plan.productNames).toEqual(['Kit']);
  });

  test('a sale line of another company does not block', () => {
    // test_avoid_removing_kit_bom_in_use: so_2 in company 2 must not block.
    expect(planBomLock([bom()], [saleLine({ companyId: 2n })])).toEqual({
      problematicLineIds: [],
      productNames: [],
    });
  });

  test('a BoM without company blocks every company', () => {
    expect(
      planBomLock([bom({ companyId: null })], [saleLine({ companyId: 2n })]).problematicLineIds,
    ).toEqual([1n]);
  });

  test('draft, invoiced, cancelled-only and non-kit lines do not block', () => {
    expect(planBomLock([bom()], [saleLine({ state: 'draft' })])).toEqual({
      problematicLineIds: [],
      productNames: [],
    });
    expect(planBomLock([bom()], [saleLine({ invoiceStatus: 'invoiced' })])).toEqual({
      problematicLineIds: [],
      productNames: [],
    });
    expect(planBomLock([bom()], [saleLine({ moveStates: ['cancel'] })])).toEqual({
      problematicLineIds: [],
      productNames: [],
    });
    expect(planBomLock([bom({ active: false })], [saleLine()])).toEqual({
      problematicLineIds: [],
      productNames: [],
    });
    expect(planBomLock([bom({ type: 'normal' })], [saleLine()])).toEqual({
      problematicLineIds: [],
      productNames: [],
    });
  });

  test('a template BoM covers its variants', () => {
    const plan = planBomLock(
      [bom({ productId: null, productTemplateVariantIds: [100n, 101n] })],
      [saleLine({ id: 3n, productId: 101n, productDisplayName: 'Variant' })],
    );
    expect(plan.problematicLineIds).toEqual([3n]);
  });

  test('product names are unique and in line id order', () => {
    const plan = planBomLock(
      [bom()],
      [
        saleLine({ id: 2n, productDisplayName: 'Kit' }),
        saleLine({ id: 1n, productDisplayName: 'Kit' }),
        saleLine({ id: 3n, productId: 200n, productDisplayName: 'Other' }),
      ],
    );
    expect(plan.problematicLineIds).toEqual([2n, 1n]);
    expect(plan.productNames).toEqual(['Kit']);
  });

  test('Odoo accumulates product ids across BoMs', () => {
    // mrp_bom.py never resets product_ids inside the loop, so the second BoM's
    // company also applies to the first BoM's product. Kept for compatibility.
    const plan = planBomLock(
      [bom(), bom({ productId: 200n, companyId: 2n })],
      [saleLine({ companyId: 2n })],
    );
    expect(plan.problematicLineIds).toEqual([1n]);
  });
});
