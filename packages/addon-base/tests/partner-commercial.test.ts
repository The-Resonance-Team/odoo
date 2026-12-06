import { describe, expect, test } from 'bun:test';
import { computeCommercialPartner } from '@odoo/addon-base';
import type { CommercialPartnerNode } from '@odoo/addon-base';

// Odoo 20 source: odoo/addons/base/models/res_partner.py:602-608
// (_compute_commercial_partner, recursive on parent_id).

function nodes(...items: CommercialPartnerNode[]): ReadonlyMap<bigint, CommercialPartnerNode> {
  return new Map(items.map((item) => [item.id, item]));
}

describe('computeCommercialPartner', () => {
  test('a root company is its own commercial partner', () => {
    expect(computeCommercialPartner(1n, nodes({ id: 1n, parentId: null }))).toBe(1n);
  });

  test('a contact under a company resolves to the company', () => {
    expect(
      computeCommercialPartner(2n, nodes({ id: 1n, parentId: null }, { id: 2n, parentId: 1n })),
    ).toBe(1n);
  });

  test('a nested contact chain resolves to the root company', () => {
    expect(
      computeCommercialPartner(
        4n,
        nodes(
          { id: 1n, parentId: null },
          { id: 2n, parentId: 1n },
          { id: 3n, parentId: 2n },
          { id: 4n, parentId: 3n },
        ),
      ),
    ).toBe(1n);
  });

  test('a child company follows its parent, as the pinned source does', () => {
    // :603-608 has no is_company branch: only the absence of parent_id stops the walk.
    expect(
      computeCommercialPartner(2n, nodes({ id: 1n, parentId: null }, { id: 2n, parentId: 1n })),
    ).toBe(1n);
  });

  test('a self-parenting partner fails closed', () => {
    expect(() => computeCommercialPartner(1n, nodes({ id: 1n, parentId: 1n }))).toThrow(
      'recursive Partner hierarchy',
    );
  });

  test('a two-node parent cycle fails closed', () => {
    expect(() =>
      computeCommercialPartner(1n, nodes({ id: 1n, parentId: 2n }, { id: 2n, parentId: 1n })),
    ).toThrow('recursive Partner hierarchy');
  });

  test('a missing partner or parent is rejected', () => {
    expect(() => computeCommercialPartner(9n, nodes({ id: 1n, parentId: null }))).toThrow(
      'partner 9 is not in the partner map',
    );
    expect(() => computeCommercialPartner(2n, nodes({ id: 2n, parentId: 1n }))).toThrow(
      'parent 1 of partner 2 is not in the partner map',
    );
  });
});
