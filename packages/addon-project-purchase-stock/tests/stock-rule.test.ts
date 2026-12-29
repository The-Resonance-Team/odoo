import { describe, expect, test } from 'bun:test';

import type { DomainLeaf } from '@odoo/addon-project';

import { addProjectToPurchaseOrderDomain, preparePurchaseOrderProjectValues } from '../index';

// Odoo 20 source: odoo-old/addons/project_purchase_stock/models/stock_rule.py
//   _prepare_purchase_order :9-15
//   _make_po_get_domain     :17-20
// Odoo case: tests/test_reordering_rule.py
//   test_po_creation_and_reuse_based_on_project (:11-66) asserts a PO with a
//   project is not reused by a projectless procurement, a PO without a project
//   is reused by a projectless procurement, and no extra PO is created.
// Odoo case: tests/test_subcontracting_project.py
//   test_project_is_propagated_to_auto_generated_subcontracting_purchase
//   (:82-126) asserts the auto-created component PO inherits the project.

const superValues = { partner_id: 3n, company_id: 1n };
const superDomain: readonly DomainLeaf[] = [
  { field: 'partner_id', operator: '=', value: 3n },
  { field: 'state', operator: 'in', value: ['draft', 'sent'] },
];

/** Caller-side domain check over plain PO candidates; ORM evaluation is out of scope. */
function candidatesMatching(
  domain: readonly DomainLeaf[],
  candidates: readonly { readonly id: string; readonly project_id: bigint | false }[],
) {
  return candidates.filter((candidate) =>
    domain.every((leaf) => leaf.field !== 'project_id' || candidate.project_id === leaf.value),
  );
}

describe('preparePurchaseOrderProjectValues (stock_rule.py:9-15)', () => {
  test('values[0] project_id takes priority over the context project (:11-12)', () => {
    expect(
      preparePurchaseOrderProjectValues({
        superValues,
        values: [{ project_id: 21n }],
        contextProjectId: 11n,
      }),
    ).toEqual({ ...superValues, project_id: 21n });
  });

  test('the context project is used when values[0] has no project (:13-14)', () => {
    expect(
      preparePurchaseOrderProjectValues({
        superValues,
        values: [{}],
        contextProjectId: 11n,
      }),
    ).toEqual({ ...superValues, project_id: 11n });
  });

  test('a falsy values[0] project falls through to the context project (:11-14)', () => {
    expect(
      preparePurchaseOrderProjectValues({
        superValues,
        values: [{ project_id: false }, {}],
        contextProjectId: 11n,
      }),
    ).toEqual({ ...superValues, project_id: 11n });
  });

  test('no project on either side leaves the super values unchanged (:15)', () => {
    expect(
      preparePurchaseOrderProjectValues({
        superValues,
        values: [{}],
        contextProjectId: null,
      }),
    ).toEqual(superValues);
  });

  test('only values[0] is read (:11)', () => {
    expect(
      preparePurchaseOrderProjectValues({
        superValues,
        values: [{}, { project_id: 31n }],
        contextProjectId: null,
      }),
    ).toEqual(superValues);
  });

  test('the auto-generated subcontracting PO inherits the context project', () => {
    // Odoo case test_project_is_propagated_to_auto_generated_subcontracting_purchase.
    expect(
      preparePurchaseOrderProjectValues({
        superValues,
        values: [{}],
        contextProjectId: 42n,
      }),
    ).toEqual({ ...superValues, project_id: 42n });
  });
});

describe('addProjectToPurchaseOrderDomain (stock_rule.py:17-20)', () => {
  test('the project leaf is appended to the super domain (:19)', () => {
    expect(addProjectToPurchaseOrderDomain({ superDomain, values: { projectId: 21n } })).toEqual([
      ...superDomain,
      { field: 'project_id', operator: '=', value: 21n },
    ]);
  });

  test('a projectless procurement searches for project = False (:19)', () => {
    expect(addProjectToPurchaseOrderDomain({ superDomain, values: {} })).toEqual([
      ...superDomain,
      { field: 'project_id', operator: '=', value: false },
    ]);
    expect(addProjectToPurchaseOrderDomain({ superDomain, values: { projectId: null } })).toEqual([
      ...superDomain,
      { field: 'project_id', operator: '=', value: false },
    ]);
  });

  test('the super domain is not mutated and a fresh array is returned', () => {
    const domain = addProjectToPurchaseOrderDomain({ superDomain, values: { projectId: 21n } });
    expect(domain).not.toBe(superDomain);
    expect(superDomain).toHaveLength(2);
  });

  test('Odoo test_po_creation_and_reuse_based_on_project: a projectless procurement skips a PO with a project', () => {
    const candidates = [
      { id: 'first po', project_id: 42n },
      { id: 'second po', project_id: false as bigint | false },
    ];
    const domain = addProjectToPurchaseOrderDomain({ superDomain, values: {} });
    // :51-53 a new projectless PO is created; :66 the projectless one is reused.
    expect(candidatesMatching(domain, candidates).map((po) => po.id)).toEqual(['second po']);
    expect(
      preparePurchaseOrderProjectValues({ superValues, values: [{}], contextProjectId: null }),
    ).not.toHaveProperty('project_id');
  });

  test('Odoo test_po_creation_and_reuse_based_on_project: a project procurement matches only its project PO', () => {
    const candidates = [
      { id: 'project po', project_id: 42n },
      { id: 'projectless po', project_id: false as bigint | false },
    ];
    const domain = addProjectToPurchaseOrderDomain({ superDomain, values: { projectId: 42n } });
    expect(candidatesMatching(domain, candidates).map((po) => po.id)).toEqual(['project po']);
  });

  test('Odoo test_po_creation_and_reuse_based_on_project: a projectless PO is not reused for a project procurement', () => {
    const candidates = [{ id: 'projectless po', project_id: false as bigint | false }];
    const domain = addProjectToPurchaseOrderDomain({ superDomain, values: { projectId: 42n } });
    expect(candidatesMatching(domain, candidates)).toEqual([]);
  });
});
